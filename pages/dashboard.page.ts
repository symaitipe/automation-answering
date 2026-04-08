import { Page } from "playwright";

export class DashboardPage {
  constructor(private page: Page) {}

  private startBtn = this.page.getByRole("button", { name: "Start" });
  private resetBtn = this.page.getByRole("button", { name: "Reset" });

  async isStartVisible(): Promise<boolean> {
    return await this.startBtn.isVisible().catch(() => false);
  }

  async isResetEnabled(): Promise<boolean> {
    return await this.resetBtn.isEnabled().catch(() => false);
  }

  async clickStart(): Promise<void> {
    await this.startBtn.click();
    console.log("[DashboardPage] Start clicked.");
  }

  async clickReset(): Promise<void> {
    await this.resetBtn.click();
    console.log("[DashboardPage] Reset clicked.");
  }

  async startFresh(): Promise<void> {
    // Case 1: Fresh load
    if (await this.isStartVisible()) {
      console.log("[DashboardPage] Fresh state.");
      await this.clickStart();
      return;
    }

    // Case 2: Previous session exists → Reset needed
    if (await this.isResetEnabled()) {
      console.log("[DashboardPage] Resetting previous session...");
      await this.clickReset();

      // Wait until Start appears
      await this.startBtn.waitFor({ state: "visible", timeout: 5000 });

      await this.clickStart();
      return;
    }

    // Case 3: Reset disabled → weird state
    throw new Error(
      "Reset button is disabled and Start not visible. Cannot proceed.",
    );
  }
}
