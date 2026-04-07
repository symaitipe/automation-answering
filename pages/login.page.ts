import { Page } from "playwright";
import { CONFIG } from "../playwright.config";

export class LoginPage {
  constructor(private page: Page) {}

  async open(): Promise<void> {
    await this.page.goto(CONFIG.siteUrl);
  }

  async login(email: string, password: string): Promise<void> {
    // Update these selectors to match your actual login form
    await this.page.fill('input[type="email"]', email);
    await this.page.fill('input[type="password"]', password);
    await this.page.click('button[type="submit"]');

    // Wait for page to settle after login
    await this.page.waitForLoadState("networkidle");
    console.log("[LoginPage] Logged in successfully.");
  }
}
