// 미리보기 전용: 새 브라우저 공간에서 공유 회차와 카드 편집 흐름을 검사한다.
const { chromium } = require("/usr/local/lib/node_modules/playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    p.setDefaultTimeout(7000);
    const btn = (n, scope = p) =>
      scope.getByRole("button", { name: n, exact: true });
    const nav = (path) => p.goto("http://localhost:5173" + path);
    const home = () => nav("/");
    await nav("/new");
    await p.locator("#nickname").fill("연결 검증");
    await p.getByLabel("습관·루틴", { exact: true }).check();
    await btn("저장").click();
    await p.locator('.home-widget').filter({has:p.getByRole('heading',{name:'루틴',exact:true})}).click();
    const gid = p.url().split("/").at(-2),
      url = (m) => "/module/" + gid + "/" + m;
    const now = new Date(),
      today = now.toLocaleDateString("en-CA"),
      tomorrow = new Date(+now + 86400000).toLocaleDateString("en-CA"),
      later = new Date(+now + 7 * 86400000).toLocaleDateString("en-CA");
    const expand=async()=>{const panel=p.locator('details.linked');if(!await panel.evaluate(el=>el.open))await panel.locator('summary').click()};
    await expand();await btn("새 활동 · 다른 모듈에 연결").click();
    const f = p.locator(".link-form");
    await f.getByLabel("활동 이름").fill("푸쉬업 검증");
    await f.getByLabel("시작 날짜").fill(today);
    await btn("일월화수목금토"[now.getDay()], f).click();
    await f.getByLabel("할 일·체크리스트").check();
    await f.getByLabel("운동·활동 기록").check();
    await btn("연결 저장", f).click();
    await f.waitFor({ state: "hidden" });
    await home();
    await p.locator('.home-widget').filter({hasText:'오늘 남은 할 일 1개'}).click();
    const item = p.locator(".activity-item").first();
    await expand();await btn("이 회차 완료", item).click();
    await btn("완료 취소", item).waitFor();
    await item.getByRole("link", { name: "운동에서 열기" }).click();
    await item.getByText("완료한 회차 · 이 모듈의 상세 입력 없음").waitFor();
    await btn("이 회차 기록하기", item).click();
    const editor=p.locator('#record-editor');await btn('+ 상세 옵션 더보기',editor).click();await editor.getByLabel("활동 유형").selectOption("맨몸");
    await editor.getByLabel("횟수").fill("12");
    await btn("변경 저장", editor).click();
    await item.getByText("완료한 회차 · 맨몸 · 12회").waitFor();
    await item.getByLabel("회차 날짜").fill(tomorrow);
    await item.getByText("이 날짜에는 예정된 회차가 없어요.").waitFor();
    await item.getByLabel("회차 날짜").fill(later);
    await item.getByText("미완료 회차 · 이 모듈의 상세 입력 없음").waitFor();
    await item.getByLabel("회차 날짜").fill(today);
    await item.getByRole("link", { name: "할 일에서 열기" }).click();
    await btn("완료 취소", item).waitFor();
    await btn("완료 취소", item).click();
    await btn("이 회차 완료", item).waitFor();
    await item.getByRole("link", { name: "운동에서 열기" }).click();
    await btn("회차 기록 수정", item).click();
    await btn('+ 상세 옵션 더보기',editor).click();await editor.getByLabel("이 회차 완료").check();
    await btn("변경 저장", editor).click();
    await item.getByText("완료한 회차 · 맨몸 · 12회").waitFor();
    await nav("/archive");
    assert.equal(
      (await p
        .locator(".archrow")
        .filter({ hasText: "푸쉬업 검증" })
        .count()) ||
        (await p
          .locator(".archrow")
          .first()
          .waitFor()
          .then(() => p.locator(".archrow").count())),
      1,
    );
    await home();
    await btn("편집").click();await btn('맞춤 카드 관리').click();
    await btn("카드 추가").click();
    const cfg = p.locator(".card-settings").last();
    await cfg.getByLabel("카드 이름").fill("이번 주 푸쉬업");
    await cfg.getByLabel("섬바디", { exact: true }).selectOption(gid);
    await cfg
      .getByLabel("연결 활동")
      .selectOption({ label: "푸쉬업 검증 · 연결 검증" });
    await cfg.getByLabel("기간").selectOption("week");
    await cfg.getByLabel("집계 대상").selectOption("done");
    await cfg.getByLabel("표시 방식").selectOption("count");
    await btn('카드 설정 저장').click();await p.getByRole('checkbox',{name:/이번 주 푸쉬업/}).check();
    while(await btn('이번 주 푸쉬업 위로').isEnabled())await btn('이번 주 푸쉬업 위로').click();
    await btn("배치 저장").click();
    await p.locator('.home-widget').first().waitFor();
    await p.reload();
    await p.locator('.home-widget').first().waitFor();
    assert.equal(
      (await p.locator('.home-widget').first().locator('p').innerText()).trim(),
      "1회",
    );
    assert.match(
      await p.locator(".home-widget").first().innerText(),
      /이번 주 푸쉬업/,
    );
    assert.equal(await p.locator('main input, main form, main details, main summary').count(),0);assert.equal(await p.locator('.widget-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),2);
    await p.screenshot({ path: "/tmp/opencode/linked-phone.png" });await p.locator('.home-widget').first().click();await p.getByText('해당 기록 1개').waitFor();await p.getByRole('link',{name:/대시보드로 돌아가기/}).click();await p.locator('.widget-grid').waitFor();
    await p.setViewportSize({ width: 1280, height: 820 });
    await p.screenshot({ path: "/tmp/opencode/linked-desktop.png" });
    await nav(url(1));
    await expand();
    await btn("연결 편집", item).click();
    await f.getByLabel("운동·활동 기록").uncheck();
    await btn("연결 저장", f).click();
    await f.waitFor({ state: "hidden" });
    await item.getByText("완료한 회차 · 맨몸 · 12회").waitFor();
    assert.equal(await btn("회차 기록 수정", item).count(), 0);
    await p.reload();
    await expand();
    await item.getByText("완료한 회차 · 맨몸 · 12회").waitFor();
    await nav(url(3));
    const form = p
      .locator("section.journalpanel")
      .filter({ has: p.getByRole("heading", { name: "새 기록" }) })
      .locator("form");
    await form.getByLabel("반복할 습관").fill("기존 습관 검증");
    await btn("기록 저장", form).click();
    const record = p.locator(".record").filter({ hasText: "기존 습관 검증" });
    await btn("다른 모듈에 연결", record).click();
    await f.getByLabel("메모·자유 노트").check();
    await btn("연결 저장", f).click();
    await expand();
    await p
      .locator(".activity-item")
      .filter({ hasText: "기존 습관 검증" })
      .waitFor();
    await nav("/archive");
    await p.locator(".archrow").first().waitFor();
    assert.equal(
      await p.locator(".archrow").filter({ hasText: "기존 습관 검증" }).count(),
      1,
    );
    await home();
    await btn("편집").click();
    await p.getByRole('checkbox',{name:/이번 주 푸쉬업/}).uncheck();
    await btn("배치 저장").click();
    await p.locator(".widget-grid").waitFor();
    assert.equal(
      await p
        .locator(".home-widget")
        .filter({ hasText: "이번 주 푸쉬업" })
        .count(),
      0,
    );
    await btn("편집").click();await btn('맞춤 카드 관리').click();
    await btn("이번 주 푸쉬업 · 설정").click();
    await btn("카드 빼기").click();
    await btn('카드 설정 저장').click();
    await p.locator(".layout-edit").waitFor({ state: "hidden" });
    await nav("/archive");
    await p.locator(".archrow").first().waitFor();
    assert.equal(
      await p.locator(".archrow").filter({ hasText: "푸쉬업 검증" }).count(),
      1,
    );
    console.log(
      "반복일·모듈 간 완료 동기화·운동 입력 분리·단일 집계·기존 기록 연결·해제 보존·카드 순서/숨김/삭제 통과",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
