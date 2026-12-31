import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync } from 'fs';
import puppeteer, { Browser } from 'puppeteer';

@Injectable()
export class CetakPdfRendererService implements OnModuleDestroy {
  private readonly logger = new Logger(CetakPdfRendererService.name);
  private browser: Browser | null = null;
  private browserLaunchPromise: Promise<Browser> | null = null;

  constructor(private readonly config: ConfigService) {}

  private async resolveExecutablePath(): Promise<string | undefined> {
    const configured = this.config.get<string>('PUPPETEER_EXECUTABLE_PATH');
    if (configured) {
      if (existsSync(configured)) {
        return configured;
      }
      this.logger.warn(
        `PUPPETEER_EXECUTABLE_PATH ("${configured}") tidak ditemukan; mencoba Chromium bawaan atau sistem.`,
      );
    }

    try {
      const bundledPath = await puppeteer.executablePath();
      if (bundledPath && existsSync(bundledPath)) {
        return bundledPath;
      }
    } catch {
      // Abaikan dan lanjut ke daftar fallback sistem.
    }

    const candidates =
      process.platform === 'win32'
        ? [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
            'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
          ]
        : [
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
            '/usr/bin/google-chrome',
            '/usr/bin/google-chrome-stable',
          ];

    for (const candidate of candidates) {
      if (existsSync(candidate)) {
        return candidate;
      }
    }

    return undefined;
  }

  private async getBrowser(): Promise<Browser> {
    if (this.browser && this.browser.connected) {
      return this.browser;
    }

    if (this.browserLaunchPromise) {
      return this.browserLaunchPromise;
    }

    const executablePath = await this.resolveExecutablePath();
    if (!executablePath) {
      throw new InternalServerErrorException(
        'Browser Chromium untuk cetak PDF tidak ditemukan di server. Jalankan instalasi Chromium Puppeteer atau atur environment PUPPETEER_EXECUTABLE_PATH.',
      );
    }

    this.browserLaunchPromise = puppeteer
      .launch({
        executablePath,
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
        ],
      })
      .then((instance) => {
        this.browser = instance;
        instance.on('disconnected', () => {
          if (this.browser === instance) {
            this.browser = null;
          }
        });
        return instance;
      })
      .finally(() => {
        this.browserLaunchPromise = null;
      });

    return this.browserLaunchPromise;
  }

  async renderPdf(params: { html: string; footerTemplate: string }): Promise<Buffer> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();

    try {
      await page.setContent(params.html, {
        waitUntil: 'domcontentloaded',
      });
      await page.emulateMediaType('print');

      const pdfBytes = await page.pdf({
        format: 'A4',
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: params.footerTemplate,
        margin: {
          top: '14mm',
          right: '14mm',
          bottom: '20mm',
          left: '14mm',
        },
        preferCSSPageSize: false,
      });

      return Buffer.from(pdfBytes);
    } finally {
      await page.close().catch(() => undefined);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.browser) {
      await this.browser.close().catch(() => undefined);
      this.browser = null;
    }
  }
}
