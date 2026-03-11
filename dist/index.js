#!/usr/bin/env node
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const index_js_1 = require("@modelcontextprotocol/sdk/server/index.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const zod_1 = require("zod");
const browser_js_1 = require("./browser.js");
// ── Tool input schemas ──────────────────────────────────────────────────────
const LoginSchema = zod_1.z.object({
    email: zod_1.z.string().email().describe("VRBO account email address"),
    password: zod_1.z.string().describe("VRBO account password"),
});
const SearchSchema = zod_1.z.object({
    location: zod_1.z.string().describe("Location to search (city, state, address, landmark)"),
    check_in: zod_1.z.string().optional().describe("Check-in date in YYYY-MM-DD format"),
    check_out: zod_1.z.string().optional().describe("Check-out date in YYYY-MM-DD format"),
    guests: zod_1.z.number().int().min(1).optional().describe("Number of guests"),
    filters: zod_1.z
        .object({
        min_price: zod_1.z.number().optional().describe("Minimum nightly price in USD"),
        max_price: zod_1.z.number().optional().describe("Maximum nightly price in USD"),
        min_bedrooms: zod_1.z.number().int().optional().describe("Minimum number of bedrooms"),
        max_bedrooms: zod_1.z.number().int().optional().describe("Maximum number of bedrooms"),
        pets_allowed: zod_1.z.boolean().optional().describe("Filter for pet-friendly properties"),
        property_type: zod_1.z.string().optional().describe("Property type (house, condo, cabin, etc.)"),
        amenities: zod_1.z.array(zod_1.z.string()).optional().describe("Required amenities (pool, hot-tub, etc.)"),
    })
        .optional()
        .describe("Optional search filters"),
});
const PropertyIdSchema = zod_1.z.object({
    property_id: zod_1.z.string().describe("VRBO property ID or listing number"),
});
const AvailabilitySchema = zod_1.z.object({
    property_id: zod_1.z.string().describe("VRBO property ID"),
    month: zod_1.z.string().describe("Month to check availability in YYYY-MM format"),
});
const PricingSchema = zod_1.z.object({
    property_id: zod_1.z.string().describe("VRBO property ID"),
    check_in: zod_1.z.string().describe("Check-in date in YYYY-MM-DD format"),
    check_out: zod_1.z.string().describe("Check-out date in YYYY-MM-DD format"),
    guests: zod_1.z.number().int().min(1).describe("Number of guests"),
});
const BookSchema = zod_1.z.object({
    property_id: zod_1.z.string().describe("VRBO property ID"),
    check_in: zod_1.z.string().describe("Check-in date in YYYY-MM-DD format"),
    check_out: zod_1.z.string().describe("Check-out date in YYYY-MM-DD format"),
    guests: zod_1.z.number().int().min(1).describe("Number of guests"),
    payment_info: zod_1.z
        .object({
        card_number: zod_1.z.string().describe("Credit card number"),
        expiry: zod_1.z.string().describe("Card expiry in MM/YY format"),
        cvv: zod_1.z.string().describe("Card CVV code"),
        name_on_card: zod_1.z.string().describe("Name as it appears on the card"),
        billing_zip: zod_1.z.string().describe("Billing zip/postal code"),
    })
        .describe("Payment information for booking"),
});
const BookingIdSchema = zod_1.z.object({
    booking_id: zod_1.z.string().describe("VRBO booking ID"),
});
const ContactHostSchema = zod_1.z.object({
    property_id: zod_1.z.string().describe("VRBO property ID"),
    message: zod_1.z.string().describe("Message to send to the host"),
});
const AddFavoriteSchema = zod_1.z.object({
    property_id: zod_1.z.string().describe("VRBO property ID to add to favorites"),
});
// ── Helper ──────────────────────────────────────────────────────────────────
function makeError(msg) {
    return new types_js_1.McpError(types_js_1.ErrorCode.InternalError, msg);
}
function jsonResult(data) {
    return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
}
// ── Tool handlers ───────────────────────────────────────────────────────────
async function handleLogin(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    await page.goto("https://www.vrbo.com/login", {
        waitUntil: "domcontentloaded",
        timeout: 30000,
    });
    await (0, browser_js_1.handleCookieConsent)(page);
    await (0, browser_js_1.dismissModals)(page);
    try {
        // Fill email
        await (0, browser_js_1.safeFill)(page, 'input[type="email"], input[name="email"], #email', args.email);
        // Click continue/next if applicable
        const continueBtn = await page.$('button[type="submit"]:has-text("Continue"), button:has-text("Next"), button:has-text("Sign in")');
        if (continueBtn) {
            await continueBtn.click();
            await page.waitForTimeout(1000);
        }
        // Fill password
        await (0, browser_js_1.safeFill)(page, 'input[type="password"], input[name="password"], #password', args.password);
        // Submit
        await page.click('button[type="submit"], button:has-text("Sign in"), button:has-text("Log in")');
        await page.waitForTimeout(3000);
        // Verify login
        const loggedIn = await (0, browser_js_1.isLoggedIn)(page);
        const currentUrl = page.url();
        if (loggedIn || (!currentUrl.includes("login") && !currentUrl.includes("signin"))) {
            const { session } = await Promise.resolve().then(() => __importStar(require("./browser.js"))).then(async (mod) => {
                const s = await mod.getBrowser();
                return { session: s };
            });
            session.isLoggedIn = true;
            return jsonResult({
                success: true,
                message: "Successfully logged in to VRBO",
                redirected_to: currentUrl,
            });
        }
        // Check for error messages
        const errorMsg = await page.$eval('[class*="error"], [data-testid="error"], [role="alert"]', (el) => el.textContent?.trim()).catch(() => null);
        return jsonResult({
            success: false,
            message: errorMsg || "Login may have failed — please verify credentials",
            current_url: currentUrl,
        });
    }
    catch (err) {
        const screenshot = await (0, browser_js_1.takeScreenshot)(page).catch(() => "");
        throw makeError(`Login failed: ${err instanceof Error ? err.message : String(err)}`);
    }
}
async function handleSearch(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    const url = (0, browser_js_1.buildSearchUrl)({
        location: args.location,
        checkIn: args.check_in,
        checkOut: args.check_out,
        adults: args.guests,
        minPrice: args.filters?.min_price,
        maxPrice: args.filters?.max_price,
        minBedrooms: args.filters?.min_bedrooms,
        maxBedrooms: args.filters?.max_bedrooms,
        pets: args.filters?.pets_allowed,
        propertyType: args.filters?.property_type,
        amenities: args.filters?.amenities,
    });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await (0, browser_js_1.handleCookieConsent)(page);
    await (0, browser_js_1.dismissModals)(page);
    await page.waitForTimeout(2000);
    // Scroll to load more results
    await (0, browser_js_1.scrollToBottom)(page);
    await page.waitForTimeout(1000);
    const results = await (0, browser_js_1.extractPropertyCards)(page);
    // Fallback: extract from page text if structured extraction failed
    if (results.length === 0) {
        const pageText = await page.evaluate(() => document.body.innerText);
        return jsonResult({
            success: true,
            location: args.location,
            search_url: url,
            results: [],
            note: "Could not extract structured results. Raw page excerpt follows.",
            page_excerpt: pageText.substring(0, 3000),
        });
    }
    return jsonResult({
        success: true,
        location: args.location,
        search_url: url,
        total_found: results.length,
        results: results.slice(0, 20), // Return top 20
    });
}
async function handleGetPropertyDetails(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    // Build property URL - try numeric ID first
    const propertyUrl = args.property_id.includes("vrbo.com")
        ? args.property_id
        : `https://www.vrbo.com/${args.property_id}`;
    await page.goto(propertyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await (0, browser_js_1.handleCookieConsent)(page);
    await (0, browser_js_1.dismissModals)(page);
    const details = await (0, browser_js_1.extractPropertyDetails)(page);
    const currentUrl = page.url();
    return jsonResult({
        success: true,
        property_id: args.property_id,
        url: currentUrl,
        details,
    });
}
async function handleGetAvailability(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    const [year, month] = args.month.split("-").map(Number);
    const propertyUrl = `https://www.vrbo.com/${args.property_id}`;
    await page.goto(propertyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await (0, browser_js_1.handleCookieConsent)(page);
    await (0, browser_js_1.dismissModals)(page);
    await page.waitForTimeout(2000);
    // Try to navigate to the correct month in the calendar
    const availability = await page.evaluate(([y, m]) => {
        const calendarData = {
            available: [],
            unavailable: [],
            month: "",
            year: y,
        };
        // Look for calendar cells with availability data
        const calendarCells = document.querySelectorAll('[class*="calendar-day"], [class*="CalendarDay"], [data-testid*="calendar"]');
        const monthNames = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December",
        ];
        calendarData.month = monthNames[m - 1] || "";
        calendarCells.forEach((cell) => {
            const dayNum = cell.textContent?.trim();
            const isUnavailable = cell.classList.toString().includes("blocked") ||
                cell.classList.toString().includes("unavailable") ||
                cell.classList.toString().includes("disabled") ||
                cell.getAttribute("aria-disabled") === "true";
            if (dayNum && /^\d+$/.test(dayNum)) {
                const dateStr = `${y}-${String(m).padStart(2, "0")}-${dayNum.padStart(2, "0")}`;
                if (isUnavailable) {
                    calendarData.unavailable.push(dateStr);
                }
                else {
                    calendarData.available.push(dateStr);
                }
            }
        });
        return calendarData;
    }, [year, month]);
    // Also extract any pricing data shown on calendar
    const pageText = await page.evaluate(() => document.querySelector('[class*="calendar"], [data-testid*="calendar"]')?.textContent || "");
    return jsonResult({
        success: true,
        property_id: args.property_id,
        month: args.month,
        availability: {
            available_dates: availability.available,
            unavailable_dates: availability.unavailable,
            month_name: availability.month,
            year: availability.year,
        },
        note: availability.available.length === 0 && availability.unavailable.length === 0
            ? "Calendar data could not be parsed. The property page was loaded but calendar structure may differ."
            : undefined,
    });
}
async function handleGetPricing(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    const url = `https://www.vrbo.com/${args.property_id}?startDate=${args.check_in}&endDate=${args.check_out}&adults=${args.guests}`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await (0, browser_js_1.handleCookieConsent)(page);
    await (0, browser_js_1.dismissModals)(page);
    await page.waitForTimeout(2500);
    const pricing = await page.evaluate(() => {
        const getText = (selector) => document.querySelector(selector)?.textContent?.trim() || "";
        const getAll = (selector) => {
            const items = [];
            document.querySelectorAll(selector).forEach((el) => {
                const label = el.querySelector('[class*="label"], [class*="name"]')?.textContent?.trim() || "";
                const amount = el.querySelector('[class*="amount"], [class*="price"], [class*="value"]')?.textContent?.trim() || "";
                if (label || amount)
                    items.push({ label, amount });
            });
            return items;
        };
        const nightlyRate = getText('[data-testid="nightly-price"], [class*="nightly-price"]') ||
            getText('[class*="price-per-night"]');
        const totalPrice = getText('[data-testid="total-price"], [class*="total-price"]') ||
            getText('[class*="price-total"]');
        const fees = getAll('[class*="fee-item"], [data-testid="price-breakdown"] > *');
        const priceBreakdownText = document.querySelector('[class*="price-breakdown"], [data-testid="price-details"]')
            ?.textContent?.trim() || "";
        return {
            nightly_rate: nightlyRate,
            total_price: totalPrice,
            fees,
            price_breakdown_text: priceBreakdownText.substring(0, 1000),
        };
    });
    return jsonResult({
        success: true,
        property_id: args.property_id,
        check_in: args.check_in,
        check_out: args.check_out,
        guests: args.guests,
        pricing,
        url,
    });
}
async function handleBookProperty(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    const loggedIn = await (0, browser_js_1.isLoggedIn)(page);
    if (!loggedIn) {
        return jsonResult({
            success: false,
            error: "Must be logged in to book a property. Use vrbo_login first.",
        });
    }
    const bookingUrl = `https://www.vrbo.com/${args.property_id}?startDate=${args.check_in}&endDate=${args.check_out}&adults=${args.guests}`;
    await page.goto(bookingUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await (0, browser_js_1.handleCookieConsent)(page);
    await (0, browser_js_1.dismissModals)(page);
    await page.waitForTimeout(2000);
    try {
        // Click book/reserve button
        const bookBtn = await page.$('button:has-text("Book"), button:has-text("Reserve"), button:has-text("Request to book"), [data-testid="book-button"]');
        if (!bookBtn) {
            return jsonResult({
                success: false,
                error: "Could not find booking button on property page",
                current_url: page.url(),
            });
        }
        await bookBtn.click();
        await page.waitForTimeout(2000);
        // Check if redirected to checkout
        const checkoutUrl = page.url();
        if (!checkoutUrl.includes("checkout") && !checkoutUrl.includes("booking")) {
            return jsonResult({
                success: false,
                error: "Did not navigate to checkout page",
                current_url: checkoutUrl,
            });
        }
        // Fill payment info
        await (0, browser_js_1.safeFill)(page, 'input[name*="card-number"], input[id*="card-number"], [data-testid="card-number"]', args.payment_info.card_number).catch(() => null);
        await (0, browser_js_1.safeFill)(page, 'input[name*="expiry"], input[id*="expiry"], [data-testid="expiry"]', args.payment_info.expiry).catch(() => null);
        await (0, browser_js_1.safeFill)(page, 'input[name*="cvv"], input[id*="cvv"], input[name*="cvc"], [data-testid="cvv"]', args.payment_info.cvv).catch(() => null);
        await (0, browser_js_1.safeFill)(page, 'input[name*="name"], input[id*="name-on-card"], [data-testid="name-on-card"]', args.payment_info.name_on_card).catch(() => null);
        await (0, browser_js_1.safeFill)(page, 'input[name*="zip"], input[id*="postal"], input[name*="postal"], [data-testid="billing-zip"]', args.payment_info.billing_zip).catch(() => null);
        return jsonResult({
            success: true,
            message: "Reached checkout page and filled payment details. Review and submit manually to confirm booking.",
            checkout_url: page.url(),
            warning: "Booking was NOT submitted automatically to prevent unintended charges. Please verify all details before completing.",
        });
    }
    catch (err) {
        return jsonResult({
            success: false,
            error: `Booking flow error: ${err instanceof Error ? err.message : String(err)}`,
            current_url: page.url(),
        });
    }
}
async function handleGetBookings() {
    const { page } = await (0, browser_js_1.getBrowser)();
    const loggedIn = await (0, browser_js_1.isLoggedIn)(page);
    if (!loggedIn) {
        return jsonResult({
            success: false,
            error: "Must be logged in to view bookings. Use vrbo_login first.",
        });
    }
    await page.goto("https://www.vrbo.com/account/trips", {
        waitUntil: "domcontentloaded",
        timeout: 30000,
    });
    await page.waitForTimeout(2500);
    const bookings = await (0, browser_js_1.extractBookings)(page);
    // Fallback: get page text
    if (bookings.length === 0) {
        const pageText = await page.evaluate(() => document.body.innerText);
        return jsonResult({
            success: true,
            bookings: [],
            note: "No structured bookings found. Raw page excerpt:",
            page_excerpt: pageText.substring(0, 3000),
            url: page.url(),
        });
    }
    return jsonResult({
        success: true,
        total: bookings.length,
        bookings,
    });
}
async function handleGetBookingDetails(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    const loggedIn = await (0, browser_js_1.isLoggedIn)(page);
    if (!loggedIn) {
        return jsonResult({
            success: false,
            error: "Must be logged in to view booking details. Use vrbo_login first.",
        });
    }
    const bookingUrl = `https://www.vrbo.com/account/trips/${args.booking_id}`;
    await page.goto(bookingUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2500);
    const details = await page.evaluate(() => {
        const getText = (selector) => document.querySelector(selector)?.textContent?.trim() || "";
        return {
            booking_id: getText('[class*="booking-id"], [data-testid="booking-id"]'),
            property_name: getText('h1, [class*="property-name"]'),
            dates: getText('[class*="dates"], [data-testid="dates"]'),
            guests: getText('[class*="guests"], [data-testid="guests"]'),
            total: getText('[class*="total"], [data-testid="total"]'),
            status: getText('[class*="status"], [data-testid="status"]'),
            host: getText('[class*="host"], [data-testid="host"]'),
            address: getText('[class*="address"], [class*="location"]'),
            check_in: getText('[class*="check-in"], [data-testid="check-in"]'),
            check_out: getText('[class*="check-out"], [data-testid="check-out"]'),
            cancellation_policy: getText('[class*="cancellation"]'),
            confirmation_code: getText('[class*="confirmation"], [data-testid="confirmation"]'),
            page_text: document.body.innerText.substring(0, 4000),
        };
    });
    return jsonResult({
        success: true,
        booking_id: args.booking_id,
        url: page.url(),
        details,
    });
}
async function handleCancelBooking(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    const loggedIn = await (0, browser_js_1.isLoggedIn)(page);
    if (!loggedIn) {
        return jsonResult({
            success: false,
            error: "Must be logged in to cancel a booking. Use vrbo_login first.",
        });
    }
    const bookingUrl = `https://www.vrbo.com/account/trips/${args.booking_id}`;
    await page.goto(bookingUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2000);
    try {
        const cancelBtn = await page.$('button:has-text("Cancel"), button:has-text("Cancel booking"), [data-testid="cancel-booking"]');
        if (!cancelBtn) {
            return jsonResult({
                success: false,
                error: "Cancel button not found. Booking may not be cancellable or page structure changed.",
                current_url: page.url(),
                page_excerpt: (await page.evaluate(() => document.body.innerText)).substring(0, 1000),
            });
        }
        return jsonResult({
            success: true,
            message: "Cancel button located. To proceed with cancellation, explicit confirmation is required.",
            booking_id: args.booking_id,
            warning: "Cancellation was NOT submitted automatically. Navigate to the booking page to confirm cancellation.",
            booking_url: bookingUrl,
        });
    }
    catch (err) {
        return jsonResult({
            success: false,
            error: `Cancel flow error: ${err instanceof Error ? err.message : String(err)}`,
        });
    }
}
async function handleContactHost(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    const loggedIn = await (0, browser_js_1.isLoggedIn)(page);
    if (!loggedIn) {
        return jsonResult({
            success: false,
            error: "Must be logged in to contact host. Use vrbo_login first.",
        });
    }
    const propertyUrl = `https://www.vrbo.com/${args.property_id}`;
    await page.goto(propertyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await (0, browser_js_1.handleCookieConsent)(page);
    await (0, browser_js_1.dismissModals)(page);
    await page.waitForTimeout(2000);
    try {
        // Find and click contact host button
        const contactBtn = await page.$('button:has-text("Contact host"), button:has-text("Contact"), a:has-text("Contact host"), [data-testid="contact-host"]');
        if (!contactBtn) {
            return jsonResult({
                success: false,
                error: "Contact host button not found on property page",
                current_url: page.url(),
            });
        }
        await contactBtn.click();
        await page.waitForTimeout(1500);
        // Find message textarea
        const messageArea = await page.$('textarea[name*="message"], textarea[id*="message"], [data-testid="message-input"], textarea');
        if (messageArea) {
            await messageArea.fill(args.message);
            return jsonResult({
                success: true,
                message: "Message composed. Submit button located on the page.",
                note: "Message was NOT sent automatically. Review and send manually.",
                current_url: page.url(),
                composed_message: args.message,
            });
        }
        return jsonResult({
            success: true,
            message: "Contact dialog opened but message textarea not found",
            current_url: page.url(),
        });
    }
    catch (err) {
        return jsonResult({
            success: false,
            error: `Contact host error: ${err instanceof Error ? err.message : String(err)}`,
        });
    }
}
async function handleGetReviews(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    const propertyUrl = `https://www.vrbo.com/${args.property_id}`;
    await page.goto(propertyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await (0, browser_js_1.handleCookieConsent)(page);
    await (0, browser_js_1.dismissModals)(page);
    await page.waitForTimeout(2000);
    // Scroll down to reviews section
    await page.evaluate(() => {
        const reviewSection = document.querySelector('[class*="review"], [data-testid="reviews"], #reviews');
        reviewSection?.scrollIntoView();
    });
    await page.waitForTimeout(1000);
    // Try to load more reviews
    const moreBtn = await page.$('button:has-text("See all reviews"), button:has-text("Load more"), button:has-text("Show more reviews")');
    if (moreBtn) {
        await moreBtn.click();
        await page.waitForTimeout(1500);
    }
    const reviews = await (0, browser_js_1.extractReviews)(page);
    // Extract summary ratings
    const ratingsSummary = await page.evaluate(() => {
        const overallRating = document.querySelector('[class*="overall-rating"], [data-testid="overall-rating"]')
            ?.textContent?.trim() || "";
        const reviewCount = document.querySelector('[class*="review-count"], [data-testid="review-count"]')
            ?.textContent?.trim() || "";
        const categories = {};
        document.querySelectorAll('[class*="rating-category"], [data-testid="rating-category"]').forEach((el) => {
            const name = el.querySelector('[class*="category-name"]')?.textContent?.trim() || "";
            const score = el.querySelector('[class*="score"], [class*="rating"]')?.textContent?.trim() || "";
            if (name)
                categories[name] = score;
        });
        return { overallRating, reviewCount, categories };
    });
    return jsonResult({
        success: true,
        property_id: args.property_id,
        ratings_summary: ratingsSummary,
        total_reviews_found: reviews.length,
        reviews,
    });
}
async function handleGetFavorites() {
    const { page } = await (0, browser_js_1.getBrowser)();
    const loggedIn = await (0, browser_js_1.isLoggedIn)(page);
    if (!loggedIn) {
        return jsonResult({
            success: false,
            error: "Must be logged in to view favorites. Use vrbo_login first.",
        });
    }
    // Try multiple possible URLs for favorites/wishlists
    await page.goto("https://www.vrbo.com/account/favorites", {
        waitUntil: "domcontentloaded",
        timeout: 30000,
    }).catch(async () => {
        await page.goto("https://www.vrbo.com/account/wishlists", {
            waitUntil: "domcontentloaded",
            timeout: 30000,
        });
    });
    await page.waitForTimeout(2500);
    const favorites = await (0, browser_js_1.extractFavorites)(page);
    if (favorites.length === 0) {
        const pageText = await page.evaluate(() => document.body.innerText);
        return jsonResult({
            success: true,
            favorites: [],
            note: "No structured favorites found.",
            page_excerpt: pageText.substring(0, 2000),
            url: page.url(),
        });
    }
    return jsonResult({
        success: true,
        total: favorites.length,
        favorites,
    });
}
async function handleAddFavorite(args) {
    const { page } = await (0, browser_js_1.getBrowser)();
    const loggedIn = await (0, browser_js_1.isLoggedIn)(page);
    if (!loggedIn) {
        return jsonResult({
            success: false,
            error: "Must be logged in to add favorites. Use vrbo_login first.",
        });
    }
    const propertyUrl = `https://www.vrbo.com/${args.property_id}`;
    await page.goto(propertyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await (0, browser_js_1.handleCookieConsent)(page);
    await (0, browser_js_1.dismissModals)(page);
    await page.waitForTimeout(2000);
    try {
        const favoriteBtn = await page.$('button[aria-label*="favorite"], button[aria-label*="wishlist"], button[aria-label*="save"], [data-testid="favorite-button"], button[class*="favorite"]');
        if (!favoriteBtn) {
            return jsonResult({
                success: false,
                error: "Favorite/save button not found on property page",
                property_id: args.property_id,
                current_url: page.url(),
            });
        }
        const wasActive = await favoriteBtn.getAttribute("aria-pressed") === "true" ||
            (await favoriteBtn.getAttribute("class") || "").includes("active");
        if (wasActive) {
            return jsonResult({
                success: true,
                message: "Property is already in favorites",
                property_id: args.property_id,
            });
        }
        await favoriteBtn.click();
        await page.waitForTimeout(1500);
        // Check if a modal appeared (e.g., "Add to list")
        const modalTitle = await page.$eval('[role="dialog"] h2, [class*="modal"] h2', (el) => el.textContent?.trim()).catch(() => null);
        return jsonResult({
            success: true,
            message: "Favorite/save button clicked",
            property_id: args.property_id,
            modal_appeared: modalTitle ? `Modal: "${modalTitle}"` : null,
            note: "If a 'create list' modal appeared, interact with it manually to complete saving.",
        });
    }
    catch (err) {
        return jsonResult({
            success: false,
            error: `Add favorite error: ${err instanceof Error ? err.message : String(err)}`,
        });
    }
}
// ── MCP Server setup ─────────────────────────────────────────────────────────
const server = new index_js_1.Server({
    name: "@striderlabs/mcp-vrbo",
    version: "1.0.0",
}, {
    capabilities: {
        tools: {},
    },
});
const TOOLS = [
    {
        name: "vrbo_login",
        description: "Log in to your VRBO account with email and password. Must be called before any tool that requires authentication (booking, favorites, bookings list, contact host).",
        inputSchema: {
            type: "object",
            properties: {
                email: { type: "string", description: "VRBO account email address" },
                password: { type: "string", description: "VRBO account password" },
            },
            required: ["email", "password"],
        },
    },
    {
        name: "vrbo_search_properties",
        description: "Search for vacation rental properties on VRBO by location and optional date/guest/filter criteria. Returns a list of matching properties with prices and ratings.",
        inputSchema: {
            type: "object",
            properties: {
                location: {
                    type: "string",
                    description: "Destination location (city, state, address, or landmark)",
                },
                check_in: {
                    type: "string",
                    description: "Check-in date in YYYY-MM-DD format",
                },
                check_out: {
                    type: "string",
                    description: "Check-out date in YYYY-MM-DD format",
                },
                guests: {
                    type: "number",
                    description: "Number of guests",
                },
                filters: {
                    type: "object",
                    description: "Optional search filters",
                    properties: {
                        min_price: { type: "number", description: "Minimum nightly price in USD" },
                        max_price: { type: "number", description: "Maximum nightly price in USD" },
                        min_bedrooms: { type: "number", description: "Minimum bedrooms" },
                        max_bedrooms: { type: "number", description: "Maximum bedrooms" },
                        pets_allowed: { type: "boolean", description: "Filter for pet-friendly properties" },
                        property_type: { type: "string", description: "Property type (house, condo, cabin, etc.)" },
                        amenities: {
                            type: "array",
                            items: { type: "string" },
                            description: "Required amenities (pool, hot-tub, wifi, etc.)",
                        },
                    },
                },
            },
            required: ["location"],
        },
    },
    {
        name: "vrbo_get_property_details",
        description: "Get detailed information about a specific VRBO property including description, amenities, photos, host info, and policies.",
        inputSchema: {
            type: "object",
            properties: {
                property_id: { type: "string", description: "VRBO property ID or listing number" },
            },
            required: ["property_id"],
        },
    },
    {
        name: "vrbo_get_availability",
        description: "Check availability calendar for a VRBO property for a specific month. Returns available and unavailable dates.",
        inputSchema: {
            type: "object",
            properties: {
                property_id: { type: "string", description: "VRBO property ID" },
                month: { type: "string", description: "Month to check in YYYY-MM format (e.g. 2025-07)" },
            },
            required: ["property_id", "month"],
        },
    },
    {
        name: "vrbo_get_pricing",
        description: "Get detailed pricing breakdown for a VRBO property for specific dates including nightly rate, cleaning fees, service fees, and total cost.",
        inputSchema: {
            type: "object",
            properties: {
                property_id: { type: "string", description: "VRBO property ID" },
                check_in: { type: "string", description: "Check-in date in YYYY-MM-DD format" },
                check_out: { type: "string", description: "Check-out date in YYYY-MM-DD format" },
                guests: { type: "number", description: "Number of guests" },
            },
            required: ["property_id", "check_in", "check_out", "guests"],
        },
    },
    {
        name: "vrbo_book_property",
        description: "Initiate booking flow for a VRBO property. Navigates to checkout and fills payment details. NOTE: Booking is NOT auto-submitted to prevent unintended charges — review and confirm manually.",
        inputSchema: {
            type: "object",
            properties: {
                property_id: { type: "string", description: "VRBO property ID" },
                check_in: { type: "string", description: "Check-in date in YYYY-MM-DD format" },
                check_out: { type: "string", description: "Check-out date in YYYY-MM-DD format" },
                guests: { type: "number", description: "Number of guests" },
                payment_info: {
                    type: "object",
                    description: "Payment information",
                    properties: {
                        card_number: { type: "string", description: "Credit card number" },
                        expiry: { type: "string", description: "Card expiry in MM/YY format" },
                        cvv: { type: "string", description: "Card CVV code" },
                        name_on_card: { type: "string", description: "Name as it appears on the card" },
                        billing_zip: { type: "string", description: "Billing zip/postal code" },
                    },
                    required: ["card_number", "expiry", "cvv", "name_on_card", "billing_zip"],
                },
            },
            required: ["property_id", "check_in", "check_out", "guests", "payment_info"],
        },
    },
    {
        name: "vrbo_get_bookings",
        description: "Retrieve all current and past bookings for the logged-in VRBO account. Requires authentication.",
        inputSchema: {
            type: "object",
            properties: {},
            required: [],
        },
    },
    {
        name: "vrbo_get_booking_details",
        description: "Get detailed information about a specific booking including property, dates, guests, pricing, and confirmation details. Requires authentication.",
        inputSchema: {
            type: "object",
            properties: {
                booking_id: { type: "string", description: "VRBO booking ID or confirmation code" },
            },
            required: ["booking_id"],
        },
    },
    {
        name: "vrbo_cancel_booking",
        description: "Locate the cancellation option for a booking. NOTE: Cancellation is NOT auto-confirmed to prevent unintended cancellations — confirm manually on the booking page. Requires authentication.",
        inputSchema: {
            type: "object",
            properties: {
                booking_id: { type: "string", description: "VRBO booking ID to cancel" },
            },
            required: ["booking_id"],
        },
    },
    {
        name: "vrbo_contact_host",
        description: "Send a message to the host of a VRBO property. Opens the contact dialog and composes the message. Requires authentication.",
        inputSchema: {
            type: "object",
            properties: {
                property_id: { type: "string", description: "VRBO property ID" },
                message: { type: "string", description: "Message to send to the host" },
            },
            required: ["property_id", "message"],
        },
    },
    {
        name: "vrbo_get_reviews",
        description: "Get reviews and ratings for a specific VRBO property including overall rating, category scores, and individual guest reviews.",
        inputSchema: {
            type: "object",
            properties: {
                property_id: { type: "string", description: "VRBO property ID" },
            },
            required: ["property_id"],
        },
    },
    {
        name: "vrbo_get_favorites",
        description: "Retrieve all saved/favorited properties for the logged-in VRBO account. Requires authentication.",
        inputSchema: {
            type: "object",
            properties: {},
            required: [],
        },
    },
    {
        name: "vrbo_add_favorite",
        description: "Add a VRBO property to favorites/saved list. Requires authentication.",
        inputSchema: {
            type: "object",
            properties: {
                property_id: { type: "string", description: "VRBO property ID to add to favorites" },
            },
            required: ["property_id"],
        },
    },
];
server.setRequestHandler(types_js_1.ListToolsRequestSchema, async () => ({
    tools: TOOLS,
}));
server.setRequestHandler(types_js_1.CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
        switch (name) {
            case "vrbo_login": {
                const parsed = LoginSchema.parse(args);
                return await handleLogin(parsed);
            }
            case "vrbo_search_properties": {
                const parsed = SearchSchema.parse(args);
                return await handleSearch(parsed);
            }
            case "vrbo_get_property_details": {
                const parsed = PropertyIdSchema.parse(args);
                return await handleGetPropertyDetails(parsed);
            }
            case "vrbo_get_availability": {
                const parsed = AvailabilitySchema.parse(args);
                return await handleGetAvailability(parsed);
            }
            case "vrbo_get_pricing": {
                const parsed = PricingSchema.parse(args);
                return await handleGetPricing(parsed);
            }
            case "vrbo_book_property": {
                const parsed = BookSchema.parse(args);
                return await handleBookProperty(parsed);
            }
            case "vrbo_get_bookings": {
                return await handleGetBookings();
            }
            case "vrbo_get_booking_details": {
                const parsed = BookingIdSchema.parse(args);
                return await handleGetBookingDetails(parsed);
            }
            case "vrbo_cancel_booking": {
                const parsed = BookingIdSchema.parse(args);
                return await handleCancelBooking(parsed);
            }
            case "vrbo_contact_host": {
                const parsed = ContactHostSchema.parse(args);
                return await handleContactHost(parsed);
            }
            case "vrbo_get_reviews": {
                const parsed = PropertyIdSchema.parse(args);
                return await handleGetReviews(parsed);
            }
            case "vrbo_get_favorites": {
                return await handleGetFavorites();
            }
            case "vrbo_add_favorite": {
                const parsed = AddFavoriteSchema.parse(args);
                return await handleAddFavorite(parsed);
            }
            default:
                throw makeError(`Unknown tool: ${name}`);
        }
    }
    catch (err) {
        if (err instanceof types_js_1.McpError)
            throw err;
        if (err instanceof zod_1.z.ZodError) {
            throw new types_js_1.McpError(types_js_1.ErrorCode.InvalidParams, `Invalid parameters: ${err.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ")}`);
        }
        throw makeError(`Tool execution failed: ${err instanceof Error ? err.message : String(err)}`);
    }
});
// ── Graceful shutdown ────────────────────────────────────────────────────────
process.on("SIGINT", async () => {
    await (0, browser_js_1.closeBrowser)();
    process.exit(0);
});
process.on("SIGTERM", async () => {
    await (0, browser_js_1.closeBrowser)();
    process.exit(0);
});
// ── Start ────────────────────────────────────────────────────────────────────
async function main() {
    const transport = new stdio_js_1.StdioServerTransport();
    await server.connect(transport);
    console.error("@striderlabs/mcp-vrbo server running on stdio");
}
main().catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
});
//# sourceMappingURL=index.js.map