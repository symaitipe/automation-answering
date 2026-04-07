import { chromium } from "playwright";
import { CONFIG } from "../playwright.config";
import { LoginPage } from "../pages/login.page";
import { DashboardPage } from "../pages/dashboard.page";
import { QuestionForm } from "../pages/questionForm.page";
import { AIService } from "../services/ai.service";

async function main() {
  console.log("--------------------------------------------------");
  console.log("  WSB AI Form Filler — TypeScript + Playwright    ");
  console.log("--------------------------------------------------\n");

  // Launch browser — equivalent to DriverManager.getDriver()
  const browser = await chromium.launch({
    headless: CONFIG.headless,
    slowMo: CONFIG.slowMo,
  });

  const page = await browser.newPage();

  try {
    // Login
    const loginPage = new LoginPage(page);
    await loginPage.open();
    await loginPage.login(CONFIG.email, CONFIG.password);

    // Click Start
    const dashboardPage = new DashboardPage(page);
    await dashboardPage.clickStart();

    // Handle questions
    await handleQuestions(page);
  } catch (err) {
    console.error("[Error] Something failed:", err);
    console.log("[Error] Browser left open for inspection.");
  }

  // Browser stays open — you review and close manually
  // await browser.close(); ← commented out intentionally
}

async function handleQuestions(page: any) {
  const questionForm = new QuestionForm(page);
  const aiService = new AIService();

  let currentIndex = await questionForm.getQuestionIndex();

  while (true) {
    // 1. Read question
    const question = await questionForm.getQuestionText();
    console.log(`Q${currentIndex}: ${question}`);

    // 2. Read char limit
    const charLimit = await questionForm.getCharLimit();
    console.log(`[Limit] ${charLimit} characters`);

    // 3. Get AI answer
    const answer = await aiService.getAnswer(question, charLimit);
    await questionForm.enterAnswer(answer);
    console.log(`A${currentIndex}: ${answer}`);

    // 4. Wait for Next or Submit
    await questionForm.waitUntilNextOrSubmit();

    if (!(await questionForm.isNextEnabled())) {
      await questionForm.clickSubmit();
      await page.waitForTimeout(2000);

      // Survey complete = truly done
      if (await questionForm.isSurveyComplete()) {
        console.log("--------------------------------------------------");
        console.log("[Done] Survey complete! Browser staying open.");
        console.log("[Done] Review and close the browser when ready.");
        console.log("--------------------------------------------------");
        break;
      }

      // Otherwise follow-up questions loading
      await questionForm.waitForFollowUpQuestions();
      currentIndex = await questionForm.getQuestionIndex();
      continue;
    }

    await questionForm.clickNext();
    await questionForm.waitForNextQuestion(currentIndex);
    currentIndex = await questionForm.getQuestionIndex();
  }
}

main();
