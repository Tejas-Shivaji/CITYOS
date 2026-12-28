import {test,expect} from "@playwright/test";

test("Bengaluru road search and mode switching",async({page})=>{
  await page.goto("/");
  await expect(page.locator(".roadTrace")).toHaveCount(1);
  const search=page.getByPlaceholder("Search Bengaluru roads");
  await search.fill("ORR");
  await search.press("Enter");
  await expect(page.locator("footer")).toContainText("Outer Ring Road");
  await page.getByRole("button",{name:"Landmarks",exact:true}).click();
  await expect(page.locator(".blrPin")).toHaveCount(8);
  await expect(page.locator(".roadTrace")).toHaveCount(0);
  await page.getByRole("button",{name:"Day",exact:true}).click();
  await expect(page.locator(".streets")).not.toHaveClass(/night/);
});
test("Namma Metro deep links work on mobile",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/?metro=network");
  const station=page.getByPlaceholder("Find a station");
  await station.fill("Indiranagar");
  await station.press("Enter");
  await expect(page).toHaveURL(/metro=Purple.Indiranagar/);
  await page.reload();
  await expect(page.locator("footer")).toContainText("Indiranagar");
  expect(await page.evaluate(()=>document.body.scrollWidth)).toBe(390);
  await page.getByRole("button",{name:"Green",exact:true}).click();
  await expect(page.locator("footer")).toContainText("Green Line");
});
