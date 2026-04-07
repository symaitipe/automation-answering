import { Page } from "playwright";

export class DashboardPage {
  constructor(private page: Page) {}

  async clickStart(): Promise<void> {
    await this.page.click("//button[contains(text(),'Start')]");
    console.log("[DashboardPage] Start clicked.");
  }
}
