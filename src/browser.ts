import { Browser, BrowserContext, Page, chromium } from "playwright";

export interface BrowserSession {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  isLoggedIn: boolean;
  cookies?: Array<{ name: string; value: string; domain: string; path: string }>;
}

let session: BrowserSession | null = null;

export async function getBrowser(): Promise<BrowserSession> {
  if (session && !session.browser.isConnected()) {
    session = null;
  }

  if (!session) {
    const browser = await chromium.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--no-first-run",
        "--no-zygote",
        "--disable-gpu",
      ],
    });

    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      viewport: { width: 1280, height: 800 },
      locale: "en-US",
      timezoneId: "America/New_York",
    });

    const page = await context.newPage();

    // Block unnecessary resources for speed
    await page.route("**/*.{png,jpg,jpeg,gif,svg,ico,woff,woff2,ttf,eot}", (route) =>
      route.abort()
    );
    await page.route("**/analytics*", (route) => route.abort());
    await page.route("**/tracking*", (route) => route.abort());

    session = { browser, context, page, isLoggedIn: false };
  }

  return session;
}

export async function closeBrowser(): Promise<void> {
  if (session) {
    await session.browser.close();
    session = null;
  }
}

export async function navigateTo(url: string, waitUntil: "load" | "domcontentloaded" | "networkidle" = "domcontentloaded"): Promise<Page> {
  const { page } = await getBrowser();
  await page.goto(url, { waitUntil, timeout: 30000 });
  return page;
}

export async function waitForElement(
  page: Page,
  selector: string,
  timeout = 10000
): Promise<void> {
  await page.waitForSelector(selector, { timeout });
}

export async function safeClick(
  page: Page,
  selector: string,
  timeout = 10000
): Promise<void> {
  await page.waitForSelector(selector, { timeout });
  await page.click(selector);
}

export async function safeFill(
  page: Page,
  selector: string,
  value: string,
  timeout = 10000
): Promise<void> {
  await page.waitForSelector(selector, { timeout });
  await page.fill(selector, value);
}

export async function getPageText(page: Page): Promise<string> {
  return await page.evaluate(() => document.body.innerText);
}

export async function extractJSON(page: Page, selector: string): Promise<unknown> {
  const text = await page.textContent(selector);
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function scrollToBottom(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
}

export async function takeScreenshot(page: Page): Promise<string> {
  const buffer = await page.screenshot({ type: "png", fullPage: false });
  return buffer.toString("base64");
}

export async function waitForNavigation(page: Page, timeout = 15000): Promise<void> {
  await page.waitForLoadState("domcontentloaded", { timeout });
}

export function buildVrboUrl(path: string, params?: Record<string, string>): string {
  const base = "https://www.vrbo.com";
  const url = new URL(path.startsWith("http") ? path : `${base}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

export function buildSearchUrl(params: {
  location: string;
  checkIn?: string;
  checkOut?: string;
  adults?: number;
  children?: number;
  pets?: boolean;
  minBedrooms?: number;
  maxBedrooms?: number;
  minPrice?: number;
  maxPrice?: number;
  amenities?: string[];
  propertyType?: string;
}): string {
  const url = new URL("https://www.vrbo.com/search/keywords:" + encodeURIComponent(params.location));

  if (params.checkIn) url.searchParams.set("startDate", params.checkIn);
  if (params.checkOut) url.searchParams.set("endDate", params.checkOut);
  if (params.adults) url.searchParams.set("adults", params.adults.toString());
  if (params.children) url.searchParams.set("children", params.children.toString());
  if (params.pets) url.searchParams.set("petIncluded", "true");
  if (params.minBedrooms) url.searchParams.set("minSleeps", params.minBedrooms.toString());
  if (params.maxBedrooms) url.searchParams.set("maxBedrooms", params.maxBedrooms.toString());
  if (params.minPrice) url.searchParams.set("minNightlyPrice", params.minPrice.toString());
  if (params.maxPrice) url.searchParams.set("maxNightlyPrice", params.maxPrice.toString());
  if (params.propertyType) url.searchParams.set("type", params.propertyType);

  return url.toString();
}

export async function extractPropertyCards(page: Page): Promise<PropertySearchResult[]> {
  await page.waitForTimeout(2000);

  const results = await page.evaluate(() => {
    const cards: PropertySearchResult[] = [];

    // Try to get listing data from the page
    const listingElements = document.querySelectorAll('[data-testid="listing-card"], [class*="PropertyCard"], [class*="listing-card"]');

    listingElements.forEach((el) => {
      const titleEl = el.querySelector('[class*="title"], h2, h3, [data-testid="property-name"]');
      const priceEl = el.querySelector('[class*="price"], [data-testid="price"]');
      const ratingEl = el.querySelector('[class*="rating"], [data-testid="rating"]');
      const linkEl = el.querySelector("a[href]");
      const imgEl = el.querySelector("img");
      const bedsEl = el.querySelector('[class*="beds"], [data-testid="beds"]');

      const href = linkEl?.getAttribute("href") || "";
      const propertyIdMatch = href.match(/\/(\d+[a-zA-Z0-9]*)/);

      cards.push({
        id: propertyIdMatch?.[1] || "",
        title: titleEl?.textContent?.trim() || "",
        price: priceEl?.textContent?.trim() || "",
        rating: ratingEl?.textContent?.trim() || "",
        url: href.startsWith("http") ? href : `https://www.vrbo.com${href}`,
        imageUrl: imgEl?.getAttribute("src") || "",
        beds: bedsEl?.textContent?.trim() || "",
      });
    });

    return cards;
  });

  return results.filter((r) => r.id || r.title);
}

export interface PropertySearchResult {
  id: string;
  title: string;
  price: string;
  rating: string;
  url: string;
  imageUrl: string;
  beds: string;
}

export async function extractPropertyDetails(page: Page): Promise<PropertyDetails> {
  await page.waitForTimeout(2000);

  return await page.evaluate(() => {
    const getText = (selector: string): string => {
      const el = document.querySelector(selector);
      return el?.textContent?.trim() || "";
    };

    const getAttr = (selector: string, attr: string): string => {
      const el = document.querySelector(selector);
      return el?.getAttribute(attr) || "";
    };

    const getAll = (selector: string): string[] => {
      return Array.from(document.querySelectorAll(selector)).map(
        (el) => el.textContent?.trim() || ""
      );
    };

    // Extract title
    const title =
      getText('h1[class*="title"]') ||
      getText("h1") ||
      getText('[data-testid="property-name"]');

    // Extract description
    const description =
      getText('[data-testid="description"]') ||
      getText('[class*="description"]') ||
      getText('[class*="about"]');

    // Extract price
    const price =
      getText('[class*="price"]') ||
      getText('[data-testid="price"]');

    // Extract rating
    const rating =
      getText('[data-testid="rating-count"]') ||
      getText('[class*="rating"]');

    // Extract amenities
    const amenities = getAll('[data-testid="amenity-item"], [class*="amenity"] li, [class*="AmenityList"] li');

    // Extract images
    const images = Array.from(document.querySelectorAll('img[class*="photo"], img[class*="gallery"], [data-testid="gallery"] img'))
      .map((img) => (img as HTMLImageElement).src)
      .filter((src) => src && !src.includes("placeholder"));

    // Extract host info
    const hostName =
      getText('[class*="host-name"]') ||
      getText('[data-testid="host-name"]');

    // Extract location/address
    const location =
      getText('[class*="location"]') ||
      getText('[data-testid="location"]') ||
      getText('[class*="address"]');

    // Extract beds/baths/guests info
    const sleeps = getText('[class*="sleeps"], [data-testid="sleeps"]');
    const bedrooms = getText('[class*="bedroom"], [data-testid="bedrooms"]');
    const bathrooms = getText('[class*="bathroom"], [data-testid="bathrooms"]');

    // Extract reviews count
    const reviewsCount = getText('[class*="review-count"], [data-testid="review-count"]');

    // Extract cancellation policy
    const cancellationPolicy = getText('[class*="cancellation"], [data-testid="cancellation"]');

    // Extract house rules
    const houseRules = getAll('[class*="house-rule"] li, [data-testid="house-rule"]');

    // Get full page text as fallback
    const pageText = document.body.innerText.substring(0, 5000);

    return {
      title,
      description,
      price,
      rating,
      amenities,
      images,
      hostName,
      location,
      sleeps,
      bedrooms,
      bathrooms,
      reviewsCount,
      cancellationPolicy,
      houseRules,
      pageText,
    };
  });
}

export interface PropertyDetails {
  title: string;
  description: string;
  price: string;
  rating: string;
  amenities: string[];
  images: string[];
  hostName: string;
  location: string;
  sleeps: string;
  bedrooms: string;
  bathrooms: string;
  reviewsCount: string;
  cancellationPolicy: string;
  houseRules: string[];
  pageText: string;
}

export async function extractReviews(page: Page): Promise<Review[]> {
  await page.waitForTimeout(1500);

  return await page.evaluate(() => {
    const reviews: Review[] = [];

    const reviewElements = document.querySelectorAll(
      '[class*="review-item"], [data-testid="review"], [class*="Review"]'
    );

    reviewElements.forEach((el) => {
      const authorEl = el.querySelector('[class*="author"], [class*="name"]');
      const textEl = el.querySelector('[class*="text"], [class*="content"], p');
      const ratingEl = el.querySelector('[class*="rating"]');
      const dateEl = el.querySelector('[class*="date"], time');

      reviews.push({
        author: authorEl?.textContent?.trim() || "",
        text: textEl?.textContent?.trim() || "",
        rating: ratingEl?.textContent?.trim() || "",
        date: dateEl?.textContent?.trim() || "",
      });
    });

    return reviews;
  });
}

export interface Review {
  author: string;
  text: string;
  rating: string;
  date: string;
}

export async function isLoggedIn(page: Page): Promise<boolean> {
  try {
    const url = page.url();
    if (url.includes("login") || url.includes("signin")) return false;

    // Check for user-specific elements
    const userMenu = await page.$('[data-testid="user-menu"], [class*="user-avatar"], [class*="account-menu"]');
    return !!userMenu;
  } catch {
    return false;
  }
}

export async function extractBookings(page: Page): Promise<Booking[]> {
  await page.waitForTimeout(2000);

  return await page.evaluate(() => {
    const bookings: Booking[] = [];

    const bookingElements = document.querySelectorAll(
      '[class*="booking-item"], [data-testid="booking-card"], [class*="trip-card"]'
    );

    bookingElements.forEach((el) => {
      const idEl = el.querySelector('[class*="booking-id"], [data-testid="booking-id"]');
      const propertyEl = el.querySelector('[class*="property-name"], h3, h4');
      const datesEl = el.querySelector('[class*="dates"], [data-testid="dates"]');
      const statusEl = el.querySelector('[class*="status"], [data-testid="status"]');
      const totalEl = el.querySelector('[class*="total"], [data-testid="total"]');
      const linkEl = el.querySelector("a[href]");

      const href = linkEl?.getAttribute("href") || "";
      const bookingIdMatch = href.match(/booking[s]?\/([^/?]+)/);

      bookings.push({
        id: idEl?.textContent?.trim() || bookingIdMatch?.[1] || "",
        propertyName: propertyEl?.textContent?.trim() || "",
        dates: datesEl?.textContent?.trim() || "",
        status: statusEl?.textContent?.trim() || "",
        total: totalEl?.textContent?.trim() || "",
        url: href.startsWith("http") ? href : `https://www.vrbo.com${href}`,
      });
    });

    return bookings;
  });
}

export interface Booking {
  id: string;
  propertyName: string;
  dates: string;
  status: string;
  total: string;
  url: string;
}

export async function extractFavorites(page: Page): Promise<FavoriteProperty[]> {
  await page.waitForTimeout(2000);

  return await page.evaluate(() => {
    const favorites: FavoriteProperty[] = [];

    const favElements = document.querySelectorAll(
      '[class*="favorite-item"], [data-testid="favorite-card"], [class*="wishlist-item"]'
    );

    favElements.forEach((el) => {
      const titleEl = el.querySelector('[class*="title"], h3, h4');
      const priceEl = el.querySelector('[class*="price"]');
      const ratingEl = el.querySelector('[class*="rating"]');
      const linkEl = el.querySelector("a[href]");
      const imgEl = el.querySelector("img");

      const href = linkEl?.getAttribute("href") || "";
      const idMatch = href.match(/\/(\d+[a-zA-Z0-9]*)/);

      favorites.push({
        id: idMatch?.[1] || "",
        title: titleEl?.textContent?.trim() || "",
        price: priceEl?.textContent?.trim() || "",
        rating: ratingEl?.textContent?.trim() || "",
        url: href.startsWith("http") ? href : `https://www.vrbo.com${href}`,
        imageUrl: imgEl?.getAttribute("src") || "",
      });
    });

    return favorites;
  });
}

export interface FavoriteProperty {
  id: string;
  title: string;
  price: string;
  rating: string;
  url: string;
  imageUrl: string;
}

export async function handleCookieConsent(page: Page): Promise<void> {
  try {
    const cookieBtn = await page.$(
      'button[id*="accept"], button[class*="accept-cookies"], [data-testid="accept-cookies"], button:has-text("Accept")'
    );
    if (cookieBtn) {
      await cookieBtn.click();
      await page.waitForTimeout(500);
    }
  } catch {
    // Ignore - cookie consent may not be present
  }
}

export async function dismissModals(page: Page): Promise<void> {
  try {
    const closeBtn = await page.$(
      'button[aria-label="Close"], button[class*="close-modal"], [data-testid="modal-close"]'
    );
    if (closeBtn) {
      await closeBtn.click();
      await page.waitForTimeout(300);
    }
  } catch {
    // Ignore - modal may not be present
  }
}
