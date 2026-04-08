import { Page } from "playwright";

export class QuestionForm {
  // Locators
  private questionNumber = "//span[contains(text(),'Q')]";
  private questionText =
    "//textarea/preceding-sibling::p[contains(@class,'text-sm')][1]";
  private answerBox = "textarea";
  private nextButton = "//button[contains(text(),'Next')]";
  private submitButton = "//button[contains(text(),'Submit')]";
  private generatingMsg =
    "//div[contains(text(),'Generating follow-up questions')]";
  private surveyComplete = "//p[contains(text(),'Survey complete!')]";
  private charCounter = "//textarea/following-sibling::div[1]";

  constructor(private page: Page) {}

  // ────────────────────────────────
  // Question Info
  // ────────────────────────────────

  async getQuestionIndex(): Promise<number> {
    await this.page.waitForSelector(this.questionNumber);
    const text = await this.page
      .locator(this.questionNumber)
      .first()
      .innerText();
    return parseInt(text.trim().split(" ")[1]);
  }

  async getQuestionText(): Promise<string> {
    await this.page.waitForSelector(this.questionText);
    return (
      await this.page.locator(this.questionText).first().innerText()
    ).trim();
  }

  // ────────────────────────────────
  // Char Limit
  // ────────────────────────────────

  async getCharLimit(): Promise<number> {
    try {
      await this.page.waitForSelector(this.charCounter, { timeout: 5000 });
      const text = await this.page
        .locator(this.charCounter)
        .first()
        .innerText();
      return parseInt(text.trim().split("/")[1]);
    } catch {
      console.log("[QuestionForm] Char counter not found — using default 500.");
      return 500;
    }
  }

  // ────────────────────────────────
  // Answer Handling
  // ────────────────────────────────

  async enterAnswer(answer: string): Promise<void> {
    await this.page.waitForSelector(this.answerBox);
    await this.page.fill(this.answerBox, answer);
  }

  // ────────────────────────────────
  // Navigation
  // ────────────────────────────────

  async clickNext(): Promise<void> {
    await this.page.waitForTimeout(2000);
    await this.page.click(this.nextButton);
  }

  async clickSubmit(): Promise<void> {
    await this.page.click(this.submitButton);
    console.log("[QuestionForm] Submit clicked.");
  }

  // ────────────────────────────────
  // State Checks
  // ────────────────────────────────

  async isNextEnabled(): Promise<boolean> {
    try {
      const btn = this.page.locator(this.nextButton).first();
      const disabled = await btn.getAttribute("disabled");
      return (await btn.isVisible()) && disabled === null;
    } catch {
      return false;
    }
  }

  async isSurveyComplete(): Promise<boolean> {
    try {
      return await this.page.locator(this.surveyComplete).isVisible();
    } catch {
      return false;
    }
  }

  // ────────────────────────────────
  // Waits / Sync
  // ────────────────────────────────

  // Wait for either Next OR Submit to be clickable
  async waitUntilNextOrSubmit(): Promise<void> {
    await Promise.race([
      this.page.waitForSelector(
        "//button[contains(text(),'Next') and not(@disabled)]",
      ),
      this.page.waitForSelector(
        "//button[contains(text(),'Submit') and not(@disabled)]",
      ),
    ]);
  }

  async waitForNextQuestion(previousIndex: number): Promise<void> {
    await this.page.waitForFunction(
      ({ xpath, prev }: { xpath: string; prev: number }) => {
        const el = document.evaluate(
          xpath,
          document,
          null,
          XPathResult.FIRST_ORDERED_NODE_TYPE,
          null,
        ).singleNodeValue;
        if (!el || !el.textContent) return false;
        const current = parseInt(el.textContent.trim().split(" ")[1]);
        return current !== prev;
      },
      { xpath: this.questionNumber, prev: previousIndex },
    );
  }

  async waitForFollowUpQuestions(): Promise<void> {
    // Wait for "Generating..." to appear
    await this.page.waitForSelector(this.generatingMsg);
    console.log("[QuestionForm] Generating follow-up questions...");

    // Wait for it to disappear
    await this.page.waitForSelector(this.generatingMsg, { state: "hidden" });
    console.log("[QuestionForm] Follow-up questions ready.");
  }
}
