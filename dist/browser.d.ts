import { Browser, BrowserContext, Page } from "playwright";
export interface BrowserSession {
    browser: Browser;
    context: BrowserContext;
    page: Page;
    isLoggedIn: boolean;
    cookies?: Array<{
        name: string;
        value: string;
        domain: string;
        path: string;
    }>;
}
export declare function getBrowser(): Promise<BrowserSession>;
export declare function closeBrowser(): Promise<void>;
export declare function navigateTo(url: string, waitUntil?: "load" | "domcontentloaded" | "networkidle"): Promise<Page>;
export declare function waitForElement(page: Page, selector: string, timeout?: number): Promise<void>;
export declare function safeClick(page: Page, selector: string, timeout?: number): Promise<void>;
export declare function safeFill(page: Page, selector: string, value: string, timeout?: number): Promise<void>;
export declare function getPageText(page: Page): Promise<string>;
export declare function extractJSON(page: Page, selector: string): Promise<unknown>;
export declare function scrollToBottom(page: Page): Promise<void>;
export declare function takeScreenshot(page: Page): Promise<string>;
export declare function waitForNavigation(page: Page, timeout?: number): Promise<void>;
export declare function buildVrboUrl(path: string, params?: Record<string, string>): string;
export declare function buildSearchUrl(params: {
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
}): string;
export declare function extractPropertyCards(page: Page): Promise<PropertySearchResult[]>;
export interface PropertySearchResult {
    id: string;
    title: string;
    price: string;
    rating: string;
    url: string;
    imageUrl: string;
    beds: string;
}
export declare function extractPropertyDetails(page: Page): Promise<PropertyDetails>;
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
export declare function extractReviews(page: Page): Promise<Review[]>;
export interface Review {
    author: string;
    text: string;
    rating: string;
    date: string;
}
export declare function isLoggedIn(page: Page): Promise<boolean>;
export declare function extractBookings(page: Page): Promise<Booking[]>;
export interface Booking {
    id: string;
    propertyName: string;
    dates: string;
    status: string;
    total: string;
    url: string;
}
export declare function extractFavorites(page: Page): Promise<FavoriteProperty[]>;
export interface FavoriteProperty {
    id: string;
    title: string;
    price: string;
    rating: string;
    url: string;
    imageUrl: string;
}
export declare function handleCookieConsent(page: Page): Promise<void>;
export declare function dismissModals(page: Page): Promise<void>;
//# sourceMappingURL=browser.d.ts.map