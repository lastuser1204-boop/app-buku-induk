import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync } from 'fs';
import type { Browser, LaunchOptions } from 'puppeteer-core';

type PuppeteerModule = typeof import('puppeteer-core');
type ChromiumModule = typeof import('@sparticuz/chromium');

// Hindari downlevel `import()` menjadi `require()` oleh TypeScript CommonJS agar
// paket ESM murni (puppeteer-core & @sparticuz/chromium) dapat dimuat di runtime Vercel.
const nativeDynamicImport = new Function('specifier', 'return import(specifier)') as <T>(
  specifier: string,
) => Promise<T>;

// Hint statis untuk @vercel/nft agar seluruh dependensi transitif ikut dibundel tanpa dieksekusi.
function _nftTraceHint(): void {
  void require('puppeteer-core');
  void require('@sparticuz/chromium');
}
void _nftTraceHint;

interface ResolvedLaunchConfig {
  executablePath: string;
  args: string[];
  headless: LaunchOptions['headless'];
  source: 'env' | 'sparticuz' | 'system';
}

@Injectable()
export class CetakPdfRendererService implements OnModuleDestroy {
  private readonly logger = new Logger(CetakPdfRendererService.name);
  private browser: Browser | null = null;
  private browserLaunchPromise: Promise<Browser> | null = null;

  constructor(private readonly config: ConfigService) {}

  private isServerlessEnv(): boolean {
    return (
      process.env.VERCEL === '1' ||
      Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
      Boolean(process.env.LAMBDA_TASK_ROOT)
    );
  }

  private getDefaultLocalArgs(): string[] {
    return [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
    ];
  }

  private findSystemExecutablePath(): string | undefined {
    const candidates =
      process.platform === 'win32'
        ? [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
            'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
          ]
        : process.platform === 'darwin'
          ? [
              '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
              '/Applications/Chromium.app/Contents/MacOS/Chromium',
              '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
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

  private async resolveSparticuzConfig(): Promise<ResolvedLaunchConfig> {
    const chromiumModule = await nativeDynamicImport<ChromiumModule>('@sparticuz/chromium');
    const chromium = chromiumModule.default;
    chromium.setGraphicsMode = false;

    const executablePath = await chromium.executablePath();
    return {
      executablePath,
      args: chromium.args,
      headless: 'shell',
      source: 'sparticuz',
    };
  }

  private async resolveLaunchConfig(): Promise<ResolvedLaunchConfig> {
    const configured = this.config.get<string>('PUPPETEER_EXECUTABLE_PATH');
    if (configured) {
      if (existsSync(configured)) {
        return {
          executablePath: configured,
          args: this.getDefaultLocalArgs(),
          headless: true,
          source: 'env',
        };
      }
      this.logger.warn(
        `PUPPETEER_EXECUTABLE_PATH ("${configured}") tidak ditemukan; mencoba fallback Chromium.`,
      );
    }

    // Pada lingkungan serverless (Vercel/Lambda), gunakan binary Linux @sparticuz/chromium.
    if (this.isServerlessEnv()) {
      return this.resolveSparticuzConfig();
    }

    // Pada lingkungan lokal/server tradisional, utamakan browser sistem yang terpasang.
    const systemPath = this.findSystemExecutablePath();
    if (systemPath) {
      return {
        executablePath: systemPath,
        args: this.getDefaultLocalArgs(),
        headless: true,
        source: 'system',
      };
    }

    // Fallback terakhir untuk container Linux minimal tanpa Chrome sistem.
    if (process.platform === 'linux') {
      try {
        return await this.resolveSparticuzConfig();
      } catch (err) {
        this.logger.warn(
          `Fallback @sparticuz/chromium gagal: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    throw new InternalServerErrorException(
      'Browser Chromium untuk cetak PDF tidak ditemukan di server. Pasang Google Chrome/Chromium atau atur environment PUPPETEER_EXECUTABLE_PATH.',
    );
  }

  private async launchBrowser(): Promise<Browser> {
    const launchConfig = await this.resolveLaunchConfig();
    this.logger.debug(
      `Menjalankan Chromium (${launchConfig.source}) dari "${launchConfig.executablePath}"`,
    );

    const puppeteerModule = await nativeDynamicImport<PuppeteerModule>('puppeteer-core');
    const puppeteer = puppeteerModule.default;

    return puppeteer.launch({
      executablePath: launchConfig.executablePath,
      headless: launchConfig.headless,
      args: launchConfig.args,
    });
  }

  private async getReusableBrowser(): Promise<Browser> {
    if (this.browser && this.browser.connected) {
      return this.browser;
    }

    if (this.browserLaunchPromise) {
      return this.browserLaunchPromise;
    }

    this.browserLaunchPromise = this.launchBrowser()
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
    const isServerless = this.isServerlessEnv();
    const browser = isServerless
      ? await this.launchBrowser()
      : await this.getReusableBrowser();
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
      if (isServerless) {
        await browser.close().catch(() => undefined);
      }
    }
  }

  /**
   * Merender beberapa dokumen HTML menjadi array PDF Buffer dalam satu sesi browser
   * (digunakan saat menggabungkan lembar Buku Induk per siswa dengan lampiran PDF rapornya).
   */
  async renderPdfMany(
    docs: Array<{ html: string; footerTemplate: string }>,
  ): Promise<Buffer[]> {
    const isServerless = this.isServerlessEnv();
    const browser = isServerless
      ? await this.launchBrowser()
      : await this.getReusableBrowser();
    const page = await browser.newPage();

    try {
      const results: Buffer[] = [];
      for (const doc of docs) {
        await page.setContent(doc.html, {
          waitUntil: 'domcontentloaded',
        });
        await page.emulateMediaType('print');

        const pdfBytes = await page.pdf({
          format: 'A4',
          printBackground: true,
          displayHeaderFooter: true,
          headerTemplate: '<span></span>',
          footerTemplate: doc.footerTemplate,
          margin: {
            top: '14mm',
            right: '14mm',
            bottom: '20mm',
            left: '14mm',
          },
          preferCSSPageSize: false,
        });
        results.push(Buffer.from(pdfBytes));
      }
      return results;
    } finally {
      await page.close().catch(() => undefined);
      if (isServerless) {
        await browser.close().catch(() => undefined);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.browser) {
      await this.browser.close().catch(() => undefined);
      this.browser = null;
    }
  }
}
