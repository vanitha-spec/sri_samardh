from pathlib import Path
import csv

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs"
DATE = "7 December 2026"
TOTAL_PAGES = 60

BUSINESS = {
    "kind": "Business Requirements Document",
    "short": "BRD",
    "file": "Sri-Samardh-Business-Requirements.docx",
    "purpose": "Define the business need, operating model, stakeholders, outcomes, business rules, scope, risks, and acceptance conditions for the Sri Samardh customer website.",
    "chapters": [
        ("1 INTRODUCTION", "Establishes the business setting and the purpose of this baseline. The project is a customer-facing tea, bakery, snacks, sweets, chocolate, and bottled-drinks ordering website for Sri Samardh. The web application is the subject; the separate Expo mobile application and its Supabase data are outside this business baseline.",
         ["Document purpose and audience", "Business and product context", "Problem statement", "Project objectives", "Proposed business solution", "Document conventions and evidence"]),
        ("2 LITERATURE SURVEY AND BUSINESS CONTEXT", "Reviews relevant digital retail patterns without importing the unrelated health-IoT example in the request. The comparison focuses on catalogue integrity, simple pickup commerce, local-file persistence, account security, and accessible web interaction. External guidance is used as design context, not as evidence that the site has a certification.",
         ["Small-shop digital ordering patterns", "Product catalogue as business information", "Pickup ordering versus delivery marketplaces", "Local SQLite operating model", "Account and session patterns", "Accessibility and standards context"]),
        ("3 BUSINESS ANALYSIS AND STAKEHOLDERS", "Identifies the business actors and the interests that must be balanced. The owner is accountable for price and availability; customers provide account contact data; staff prepare pickup orders; the system records the transactional snapshot. Personal data and pricing are handled only for the stated shop purpose.",
         ["Stakeholder register", "Customer segments and needs", "Owner and counter-staff responsibilities", "Business capabilities and boundaries", "Assumptions and dependencies", "Stakeholder communication and decisions"]),
        ("4 BUSINESS PROCESS AND CUSTOMER JOURNEYS", "Describes the expected path from account creation to pickup. Menu browsing, cart changes, and checkout are online; payment and collection remain in person. The owner receives orders in the local dashboard and moves each order through its operational status. The business must not imply delivery or online payment.",
         ["Unauthenticated entry and account creation", "Returning-customer sign-in", "Menu discovery and filtering", "Multi-item cart and totals", "Pickup order submission", "Counter preparation and collection"]),
        ("5 CATALOGUE, PRICING AND OPERATING RULES", "Sets the source-of-truth expectations for a dynamic menu. The supplied 82-row CSV is imported once into SQLite; existing priced products also remain in the database. Product identity includes brand, variant, pack size, price and unit, so identical product names can be distinct purchasable options. Only confirmed, in-stock items are orderable.",
         ["CSV as initial product input", "Category and product identity", "Biscuits, chocolates and loose items", "Beverage pack variants and price points", "Availability and stock responsibility", "Price changes and data stewardship"]),
        ("6 BUSINESS VALUE, BENEFITS AND ACCEPTANCE", "Links delivery to outcomes that the owner can observe. The system reports an estimated customer cart total, revalidates the current SQLite price at order time, and gives the owner an active-order queue and daily pickup-sales summary. Targets are proposed for owner approval; no historic business baseline was supplied.",
         ["Customer convenience and clarity", "Counter workflow and order visibility", "Pricing confidence and reconciliation", "Business KPI definitions", "Success thresholds and measurement", "Business acceptance and sign-off"]),
        ("7 SECURITY, PRIVACY AND BUSINESS RISK", "Frames operational duties around account and order data. Passwords are stored as scrypt hashes; sessions use signed HTTP-only cookies; the database also contains customer contact and order data. Encryption at rest, email verification, password recovery, a privacy policy, and a retention schedule are not currently implemented or confirmed.",
         ["Customer-data inventory and purpose", "Account abuse and authentication risk", "Order-data confidentiality", "Local database and backup risk", "Supplier, staff and operational risk", "Risk ownership and treatment"]),
        ("8 DELIVERY, TESTING AND SUPPORT", "Defines controlled introduction and operation. The site has been linted, type-checked, production-built, and exercised through account/cart flows in a local environment; this is not a production load, payment, or recovery test. A persistent single-host SQLite deployment and owner-confirmed catalogue remain prerequisites for launch.",
         ["Implementation and configuration readiness", "Catalog review and staff training", "Pilot and acceptance sequence", "Support and incident handling", "Backup, restore and continuity practice", "Release and rollback checklist"]),
        ("9 DECISIONS, ROADMAP AND REFERENCES", "Separates confirmed behavior from choices that need owner approval. Near-term decisions include public launch, data policy, exact address, stock semantics, and retention. Later options include email verification, password reset, order history, notifications, and a managed shared database. These are recommendations until separately approved and delivered.",
         ["Confirmed business decisions", "Open owner decisions", "Roadmap prioritization", "Options appraisal and dependencies", "Glossary and abbreviations", "References and evidence register"]),
    ],
}

FUNCTIONAL = {
    "kind": "Functional Requirements Document",
    "short": "FRD",
    "file": "Sri-Samardh-Functional-Requirements.docx",
    "purpose": "Specify actor-visible functions, business rules, inputs, outputs, errors, and acceptance tests for the Sri Samardh customer website and owner dashboard.",
    "chapters": [
        ("1 OVERVIEW AND FUNCTIONAL BOUNDARIES", "Defines who uses the website and what the requirements cover. The core actors are an unauthenticated visitor, signed-in customer, shop administrator, and counter staff using the admin queue. Requirements here describe the web system, not the separate mobile Supabase application or payment processing.",
         ["Purpose, conventions and requirement language", "System actors and permissions", "In-scope functions", "Explicit exclusions", "Preconditions and assumptions", "Functional dependency map"]),
        ("2 CUSTOMER REGISTRATION, SIGN-IN AND PROFILE", "Specifies email/password accounts with required full name, phone and address. The server validates profile fields, hashes passwords, prevents duplicate emails, issues a signed session cookie, and applies login-attempt limits. A customer can edit name, phone and address; email change, verification, and password recovery are not available.",
         ["Registration form and required fields", "Registration validation and duplicate handling", "Password handling and stored credential", "Sign-in and failed-attempt response", "Session creation, expiry and sign-out", "Account profile view and edit"]),
        ("3 MENU DISCOVERY AND PRODUCT AVAILABILITY", "Covers category filters, text search, product cards, brand/variant/pack labels and live price display from SQLite. The page filters out products whose price is absent or stock flag is false. Product changes are owner-managed through the dashboard; the current web session does not reserve stock.",
         ["Menu page entry and server data", "Category filtering", "Search across names, brands and variants", "Product card content and price display", "Available versus unavailable rules", "Catalog empty/error states"]),
        ("4 CART AND QUANTITY MANAGEMENT", "Defines a client-side cart keyed by product ID. A customer may add multiple distinct products; repeated additions increment a line; quantity controls permit removal and cap each line at 99. The cart stores a local snapshot for display but the server price and stock are authoritative at order submission.",
         ["Adding a menu product", "Line identity and duplicate additions", "Quantity increment and decrement", "Remove line and empty state", "Item count and estimated total", "Local persistence, sign-out and stale cart"]),
        ("5 CHECKOUT, ORDER AND PICKUP", "Specifies pickup-only submission. Checkout takes an optional note and cash/UPI-at-pickup selection, while name, email and phone come from the signed-in profile. The server validates a non-empty bounded item list and current availability/prices, calculates paise totals, stores an order and item snapshots transactionally, and returns a reference.",
         ["Checkout entry and customer summary", "Payment-at-pickup selection", "Submission payload and validation", "Authoritative price and stock check", "Order transaction and receipt", "Order confirmation and tracking"]),
        ("6 ADMINISTRATION AND COUNTER FULFILMENT", "Covers the password-gated admin API and dashboard. The owner can view products and active orders, edit prices and stock, create/delete products, and change order statuses. New-order polling occurs every 15 seconds. The application does not send automated email or SMS alerts.",
         ["Admin authentication and session", "Dashboard catalog and order load", "Product price and stock edit", "Product create and delete", "Order status transition", "Queue refresh and daily summary"]),
        ("7 API, DATA AND INTEGRATION REQUIREMENTS", "Describes Next.js server endpoints, SQLite persistence, browser storage, and optional Groq chat. Customer requests use HTTP JSON; sensitive data is derived from the validated session, not trusted from a cart. SQLite is the website data store; Supabase is still used by the separate mobile app only.",
         ["Customer session endpoints", "Profile update endpoint", "Order creation endpoint", "Admin data and order endpoint", "Chat endpoint and optional provider", "CSV import and SQLite migration"]),
        ("8 USABILITY, ACCESSIBILITY AND FAILURE BEHAVIOR", "Defines observable usability and recovery behavior. Forms expose labels and validation; product availability and cart totals are visible; API errors should not create success-shaped results. English, Telugu and Hindi text is present in selected menu/chat surfaces, but complete translation of every screen is not promised.",
         ["Responsive menu and navigation", "Keyboard and form interaction", "Status and error feedback", "Network and database failure behavior", "Language and localization boundary", "PWA and offline expectations"]),
        ("9 ACCEPTANCE, TESTING AND TRACEABILITY", "Provides runnable checks for core requirements. API tests should validate malformed fields, duplicate accounts, authentication gates, quantity bounds, unavailable products, price changes, transaction rollback, and account deletion behavior. Browser tests should confirm category/search functionality and cross-page cart totals without creating real orders.",
         ["Requirement verification method", "Customer-account acceptance cases", "Menu and cart acceptance cases", "Order and price-integrity cases", "Admin and operational cases", "Traceability and deferred requirements"]),
    ],
}

SRS = {
    "kind": "System Requirements Specification",
    "short": "SRS",
    "file": "Sri-Samardh-System-Requirements-Specification.docx",
    "purpose": "Provide a technical, testable specification of system context, architecture, interfaces, data, functional behavior, quality constraints, deployment, and verification.",
    "chapters": [
        ("1 INTRODUCTION AND SYSTEM SCOPE", "Defines the system under specification as the Next.js App Router website and PWA backed by a local SQLite database. It includes customer authentication/profile, menu and cart, pickup-order processing, admin operations, and optional chat. The Expo application and Supabase project are external systems outside this web SRS.",
         ["Purpose and document conventions", "Product perspective and context", "System boundary and interfaces", "User classes and operating environment", "Assumptions and dependencies", "Standards and source references"]),
        ("2 EXTERNAL INTERFACES AND USE CASES", "Describes user-facing browser pages and HTTP JSON APIs. Pages are rendered with server components where database access is needed and client components for interactive cart/forms. Authentication gates protect menu, cart, checkout and chat. Requests and errors use HTTP status codes and JSON messages.",
         ["Browser UI interface", "Customer sign-up/sign-in interface", "Profile and session API", "Cart and order API", "Admin interface and API", "Chat/provider integration boundary"]),
        ("3 ARCHITECTURE, DFD AND UML VIEWS", "Explains a single-host web architecture: browser, Next.js server, SQLite file, and optional Groq provider. Data flows from the versioned CSV through migration to the product tables, then to menu display, local cart snapshots and server-validated order records. Diagram tables in this section are logical views, not generated runtime telemetry.",
         ["Logical component architecture", "Context and trust boundaries", "Menu and order data-flow diagram", "Customer use-case model", "Signup/sign-in sequence", "Order activity and state diagram"]),
        ("4 DETAILED FUNCTIONAL REQUIREMENTS", "Uses stable SRS identifiers and shall-statements. Requirements describe current supported behavior and preserve important limits. Customer identity comes from a signed cookie; the browser supplies item IDs and quantities only. Every order is recalculated from product rows and inserted with line-item snapshots under a SQLite transaction.",
         ["Customer registration requirements", "Authentication and session requirements", "Profile management requirements", "Menu/search and product display", "Cart and quantity requirements", "Checkout/order submission requirements"]),
        ("5 DATA MODEL, CATALOG AND MIGRATION", "Specifies the SQLite entities and integrity constraints. Products store price in integer paise, stock, category, brand, variant, pack size, unit and synonyms. Orders link customer identity while retaining name/email/phone snapshots; order items snapshot product presentation and unit price. Migrations are versioned and catalog import is one-time.",
         ["Category and product entities", "Customer and password-hash entity", "Order and order-item snapshots", "Rate-limit and secret tables", "CSV parser and catalog migration", "Transaction, index and foreign-key rules"]),
        ("6 SECURITY, PRIVACY AND SAFETY", "Documents implemented controls and remaining gaps. Sessions are signed with an SQLite-held application secret and set HTTP-only, SameSite=Strict, path-wide cookies; production enables Secure. Password hashing uses Node scrypt with random salt. API routes validate server-side. No email verification, reset, at-rest encryption, formal privacy policy, or documented retention mechanism exists.",
         ["Authentication and password storage", "Cookie and session validation", "Authorization and trust boundaries", "Input validation and error exposure", "Personal data and minimization", "Threats, mitigations and residual risk"]),
        ("7 NON-FUNCTIONAL REQUIREMENTS", "Separates measured facts from proposed thresholds. The code defines a 15-second admin polling interval, a customer session duration of 30 days, a 5-attempt/15-minute account rate limit, and chat rate limits. No load or availability SLO has been approved. Proposed performance/security targets require owner and deployment approval.",
         ["Performance and responsiveness", "Availability and recoverability", "Security quality objectives", "Usability and accessibility", "Maintainability and observability", "Scalability and capacity limits"]),
        ("8 DEPLOYMENT, OPERATIONS AND RECOVERY", "Requires Node.js 22.13 or newer for built-in node:sqlite and durable storage for `web/.data/sri-samardh.sqlite`. SQLite WAL and a five-second busy timeout are configured. The documented model is one persistent host; ephemeral/serverless and horizontally scaled deployments are not supported without redesign.",
         ["Runtime and software requirements", "Minimum hardware and capacity assumptions", "Environment and secret configuration", "Persistent filesystem and backup", "Start, stop, upgrade and rollback", "Monitoring and incident response"]),
        ("9 VERIFICATION, TRACEABILITY AND OPEN ISSUES", "Defines test evidence needed before release: lint, TypeScript, production build, API validation, account and cart journeys, SQLite integrity, backup restore, and owner acceptance. Local browser smoke tests are not production testing. Open issues include email verification, password recovery, retention, privacy/legal review, operational stock model, and production hosting.",
         ["Verification plan and test levels", "Functional test cases", "Security and privacy tests", "Data integrity and recovery tests", "Requirements traceability matrix", "Open decisions, limitations and references"]),
    ],
}

BUSINESS.update({
    "figures": [
        ("Figure 1", "Customer website and shop context", 7),
        ("Figure 2", "Stakeholder and responsibility map", 20),
        ("Figure 3", "Customer-to-pickup business journey", 30),
        ("Figure 4", "Business evidence and review loop", 54),
    ],
    "tables": [
        ("Table 1", "Document control and approval", 2),
        ("Table 2", "Stakeholder register", 20),
        ("Table 3", "CSV product and price summary", 33),
        ("Table 4", "Business risk register", 48),
    ],
    "page_figures": {
        0: ("Figure 1", "Customer website and shop context", ["Customer browser", "Next.js website", "Local SQLite", "Owner / counter staff"], "Information and responsibility boundary; pickup payment remains in-store."),
        13: ("Figure 2", "Stakeholder responsibility map", ["Customer\nAccount and order", "Owner\nPrice, stock, policy", "Staff\nPrepare and hand over", "Website\nValidate and record"], "Each actor owns a distinct business decision or action."),
        23: ("Figure 3", "Customer-to-pickup business journey", ["Register / sign in", "Browse available menu", "Build multi-item cart", "Submit pickup order", "Prepare, collect, pay"], "End-to-end pickup journey; no delivery or online payment."),
        47: ("Figure 4", "Business evidence and review loop", ["Owner confirms catalog", "Staff tests process", "Customer journey is checked", "Evidence and exceptions reviewed"], "Use measurable evidence and owner sign-off before launch."),
    },
    "page_refs": {
        6: "[R1], [R2]",
        7: "[R2], [R3]",
        24: "[R1], [R3]",
        26: "[R1]",
        27: "[R1], [R3]",
        36: "[R2], [R3]",
        42: "[R7], [R8], [R10]",
        44: "[R5], [R6], [R12]",
    },
})
FUNCTIONAL.update({
    "figures": [
        ("Figure 1", "Functional actor and feature map", 7),
        ("Figure 2", "Registration and session sequence", 14),
        ("Figure 3", "Menu-to-cart interaction", 27),
        ("Figure 4", "Checkout validation and order sequence", 36),
        ("Figure 5", "Functional verification trace", 54),
    ],
    "tables": [
        ("Table 1", "Document control and approval", 2),
        ("Table 2", "Customer account field rules", 13),
        ("Table 3", "Menu availability and cart rules", 29),
        ("Table 4", "Order API validation rules", 35),
        ("Table 5", "Acceptance case summary", 53),
    ],
    "page_figures": {
        0: ("Figure 1", "Functional actor and feature map", ["Visitor\nRegister / sign in", "Customer\nMenu / cart / checkout", "Admin\nCatalog / queue", "SQLite\nProfiles / products / orders"], "Actors and principal capabilities within the web boundary."),
        7: ("Figure 2", "Registration and session sequence", ["Customer submits form", "Server validates fields", "SQLite stores profile + hash", "Signed HTTP-only session", "Protected page response"], "Registration succeeds only after validation and persistence."),
        20: ("Figure 3", "Menu-to-cart interaction", ["SQLite product + stock", "Available product card", "Add / adjust quantity", "Browser localStorage", "Cart count + total"], "Cart display is local; server remains authoritative at checkout."),
        29: ("Figure 4", "Checkout validation and order sequence", ["Customer cart IDs + quantities", "Session identity", "Current SQLite stock + price", "Atomic order + snapshots", "Order reference"], "Reject stale/unavailable products before confirming an order."),
        47: ("Figure 5", "Functional verification trace", ["FR identifier", "UI/API behavior", "Expected status", "Database assertion", "Evidence / defect"], "Link each requirement to a reproducible acceptance test."),
    },
    "page_refs": {
        6: "[R3], [R4]",
        7: "[R3], [R7], [R8]",
        11: "[R3], [R9]",
        18: "[R3], [R6]",
        24: "[R3], [R11]",
        36: "[R3], [R5], [R6]",
        42: "[R10]",
        47: "[R2], [R3]",
    },
})
SRS.update({
    "figures": [
        ("Figure 1", "System context and trust boundary", 7),
        ("Figure 2", "Logical component architecture", 15),
        ("Figure 3", "Menu and order data-flow diagram", 21),
        ("Figure 4", "Customer use-case model", 18),
        ("Figure 5", "Signup/sign-in sequence", 27),
        ("Figure 6", "Single-host deployment view", 50),
    ],
    "tables": [
        ("Table 1", "Document control and approval", 2),
        ("Table 2", "External interface inventory", 12),
        ("Table 3", "Entity and relationship summary", 31),
        ("Table 4", "Security controls and residual gaps", 42),
        ("Table 5", "Requirements traceability matrix", 54),
    ],
    "page_figures": {
        0: ("Figure 1", "System context and trust boundary", ["Browser / customer", "Next.js server\nRoutes and UI", "SQLite file\nPersistent web data", "Optional Groq API\nChat only"], "External boundaries; the separate Expo/Supabase mobile app is excluded."),
        8: ("Figure 2", "Logical component architecture", ["Next.js pages", "React client state", "Server route handlers", "SQLite data layer", "Persistent host"], "Render, request, persistence and host responsibilities."),
        11: ("Figure 4", "Customer use-case model", ["Customer\nSign up / in", "Customer\nMenu / cart", "Customer\nPickup order", "Admin\nCatalog / queue"], "Use cases exposed to the authorized customer and owner roles."),
        14: ("Figure 3", "Menu and order data-flow diagram", ["CSV import\n(one-time)", "SQLite catalog", "Menu + cart\n(browser)", "Server validates\ncurrent price/stock", "Orders + snapshots"], "Data flow keeps price authority and order persistence on the server."),
        20: ("Figure 5", "Signup/sign-in sequence", ["Customer", "Browser form", "Auth API", "SQLite customer row", "Signed session cookie"], "Identity is established only after server validation."),
        43: ("Figure 6", "Single-host deployment view", ["Browser over HTTPS", "Node.js 22.13+", "Next.js application", "Persistent .data volume", "SQLite WAL database"], "One persistent host; no ephemeral filesystem or independent replicas."),
    },
    "page_refs": {
        6: "[R4], [R5]",
        8: "[R3], [R4]",
        14: "[R1], [R3], [R6]",
        18: "[R3], [R11]",
        29: "[R3], [R6]",
        30: "[R5], [R6]",
        36: "[R7], [R8], [R9]",
        41: "[R10]",
        43: "[R2], [R5], [R12]",
    },
})

REFERENCES = [
    ("R1", "Project owner-provided requirements", "Conversation requirements dated 5 December 2026: customer accounts, menu/cart behavior, product prices and 82-row catalog. Internal project input; confirm prices and availability with the owner before launch."),
    ("R2", "Sri Samardh web README", "Project operating and deployment notes, customer account behavior, SQLite constraints, and known gaps. Internal source: web/README.md."),
    ("R3", "Sri Samardh implementation source", "Next.js routes and components under web/src, SQLite schema/migrations under web/src/lib/sqlite, and web/data/menu-catalog.csv. Implementation baseline reviewed 7 December 2026."),
    ("R4", "Next.js App Router documentation", "Next.js documentation, App Router. https://nextjs.org/docs/app (accessed 7 December 2026)."),
    ("R5", "Node.js SQLite API", "Node.js documentation, node:sqlite. https://nodejs.org/api/sqlite.html (accessed 7 December 2026)."),
    ("R6", "SQLite documentation", "SQLite documentation portal, SQL language, transactions and database files. https://www.sqlite.org/docs.html (accessed 7 December 2026)."),
    ("R7", "OWASP Authentication Cheat Sheet", "OWASP Cheat Sheet Series, Authentication. https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html (accessed 7 December 2026)."),
    ("R8", "OWASP Password Storage Cheat Sheet", "OWASP Cheat Sheet Series, Password Storage. https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html (accessed 7 December 2026)."),
    ("R9", "NIST SP 800-63B-4", "NIST, Digital Identity Guidelines: Authentication and Authenticator Management, SP 800-63B-4, July 2025. https://pages.nist.gov/800-63-4/sp800-63b.html."),
    ("R10", "W3C WCAG 2.2", "W3C Recommendation, Web Content Accessibility Guidelines (WCAG) 2.2, 5 October 2023. https://www.w3.org/TR/WCAG22/."),
    ("R11", "RFC 9110", "IETF, HTTP Semantics, RFC 9110, June 2022. https://www.rfc-editor.org/rfc/rfc9110."),
    ("R12", "SQLite Write-Ahead Logging", "SQLite documentation, Write-Ahead Logging. https://www.sqlite.org/wal.html (accessed 7 December 2026)."),
]

DEFINITIONS = [
    ("Admin", "Shop owner/operator using the protected dashboard."),
    ("Cart line", "One product ID, displayed price snapshot, variant and quantity in browser localStorage."),
    ("CSV", "Comma-separated values; the initial supplied product catalogue file."),
    ("Customer", "A registered website user with a server-stored profile."),
    ("FR", "Functional requirement; a behavior the system must provide."),
    ("Paise", "One hundredth of an Indian rupee; monetary values are stored as integer paise."),
    ("Pickup", "Customer collects an order at the shop and pays at collection."),
    ("SRS", "System Requirements Specification."),
    ("SQLite", "Embedded relational database used locally by the web application."),
    ("Stock flag", "Boolean product state; it is not a decrementing inventory count."),
    ("WAL", "SQLite write-ahead logging journal mode."),
]

FIGURES = [
    ("Figure 1", "System context and trust boundary", 7),
    ("Figure 2", "Stakeholder and responsibility map", 20),
    ("Figure 3", "Customer-to-pickup business journey", 30),
    ("Figure 4", "Requirement traceability flow", 54),
]
TABLES = [
    ("Table 1", "Document control and approval", 2),
    ("Table 2", "Stakeholder register", 20),
    ("Table 3", "Business rules summary", 36),
    ("Table 4", "Risk register and owners", 48),
]

def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), fill)
    tc_pr.append(shading)


def set_cell_text(cell, text, bold=False, color="29261F", size=9):
    cell.text = ""
    paragraph = cell.paragraphs[0]
    paragraph.paragraph_format.space_after = Pt(1)
    run = paragraph.add_run(str(text))
    run.bold = bold
    run.font.name = "Arial"
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor.from_string(color)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def add_page_field(paragraph, instruction):
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    code = OxmlElement("w:instrText")
    code.set(qn("xml:space"), "preserve")
    code.text = instruction
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for element in (begin, code, separate, text, end):
        run._r.append(element)


def add_page_number_footer(section, doc):
    footer = section.footer
    paragraph = footer.paragraphs[0]
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.space_before = Pt(0)
    paragraph.paragraph_format.space_after = Pt(0)
    run = paragraph.add_run(f"Sri Samardh | {doc['short']} | Page ")
    run.font.name = "Arial"
    run.font.size = Pt(8)
    run.font.color.rgb = RGBColor(110, 100, 87)
    add_page_field(paragraph, "PAGE")
    run = paragraph.add_run(f" of {TOTAL_PAGES}")
    run.font.name = "Arial"
    run.font.size = Pt(8)
    run.font.color.rgb = RGBColor(110, 100, 87)


def add_header(section, doc):
    paragraph = section.header.paragraphs[0]
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    paragraph.paragraph_format.space_after = Pt(0)
    run = paragraph.add_run(f"SRI SAMARDH  /  {doc['short']}  /  VERSION 1.0")
    run.font.name = "Arial"
    run.font.size = Pt(8)
    run.font.bold = True
    run.font.color.rgb = RGBColor.from_string("466D4A")


def style_document(document, doc):
    section = document.sections[0]
    section.top_margin = Inches(0.65)
    section.bottom_margin = Inches(0.62)
    section.left_margin = Inches(0.78)
    section.right_margin = Inches(0.78)
    section.header_distance = Inches(0.3)
    section.footer_distance = Inches(0.28)
    add_header(section, doc)
    add_page_number_footer(section, doc)

    normal = document.styles["Normal"]
    normal.font.name = "Arial"
    normal.font.size = Pt(9.5)
    normal.font.color.rgb = RGBColor.from_string("29261F")
    normal.paragraph_format.space_after = Pt(5)
    normal.paragraph_format.line_spacing = 1.04
    for name, size, color in [
        ("Title", 28, "3D251A"),
        ("Heading 1", 15, "3D251A"),
        ("Heading 2", 12, "466D4A"),
        ("Heading 3", 10, "6F3E25"),
    ]:
        style = document.styles[name]
        style.font.name = "Arial"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.space_before = Pt(4)
        style.paragraph_format.space_after = Pt(5)
        style.paragraph_format.keep_with_next = True


def add_page_break(document):
    document.add_page_break()


def add_title(document, text, level=1):
    paragraph = document.add_paragraph(style=f"Heading {level}")
    paragraph.paragraph_format.keep_with_next = True
    paragraph.add_run(text)
    return paragraph


def add_body(document, text, bold_lead=None):
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.widow_control = True
    if bold_lead and text.startswith(bold_lead):
        paragraph.add_run(bold_lead).bold = True
        paragraph.add_run(text[len(bold_lead):])
    else:
        paragraph.add_run(text)
    return paragraph


def add_bullets(document, values, numbered=False):
    style = "List Number" if numbered else "List Bullet"
    for value in values:
        paragraph = document.add_paragraph(style=style)
        paragraph.paragraph_format.left_indent = Inches(0.23)
        paragraph.paragraph_format.first_line_indent = Inches(-0.15)
        paragraph.paragraph_format.space_after = Pt(2)
        paragraph.add_run(value)


def add_table(document, headers, rows, widths=None):
    table = document.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"
    for index, header in enumerate(headers):
        set_cell_text(table.rows[0].cells[index], header, bold=True, color="FFFFFF", size=8)
        set_cell_shading(table.rows[0].cells[index], "466D4A")
    for row_index, row in enumerate(rows):
        cells = table.add_row().cells
        for index, value in enumerate(row):
            set_cell_text(cells[index], value, size=8)
            if row_index % 2 == 1:
                set_cell_shading(cells[index], "F7F2E9")
    if widths:
        for row in table.rows:
            for index, width in enumerate(widths):
                row.cells[index].width = Inches(width)
    return table


def add_diagram(document, number, title, labels, caption):
    add_title(document, title, 3)
    table = document.add_table(rows=1, cols=len(labels))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"
    for index, label in enumerate(labels):
        cell = table.rows[0].cells[index]
        set_cell_text(cell, label, bold=True, color="3D251A", size=8)
        set_cell_shading(cell, "F8F0DF" if index % 2 == 0 else "EAF0E4")
    paragraph = document.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.space_before = Pt(2)
    paragraph.paragraph_format.space_after = Pt(3)
    run = paragraph.add_run(f"{number}. {caption}")
    run.italic = True
    run.font.size = Pt(8)
    run.font.color.rgb = RGBColor.from_string("776F62")


def add_cover(document, doc):
    for _ in range(3):
        document.add_paragraph()
    p = document.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("SRI SAMARDH")
    r.bold = True
    r.font.name = "Arial"
    r.font.size = Pt(17)
    r.font.color.rgb = RGBColor.from_string("466D4A")
    p = document.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(23)
    p.paragraph_format.space_after = Pt(15)
    r = p.add_run(doc["kind"].upper())
    r.bold = True
    r.font.size = Pt(25)
    r.font.color.rgb = RGBColor.from_string("3D251A")
    p = document.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("Customer Website and Pickup Ordering System")
    r.font.size = Pt(16)
    r.font.color.rgb = RGBColor.from_string("776F62")
    for _ in range(3):
        document.add_paragraph()
    add_table(document, ["Document property", "Value"], [
        ("Project", "Sri Samardh customer website"),
        ("Document ID", f"SS-WEB-{doc['short']}-001"),
        ("Version / status", "1.0 / Baseline for stakeholder review"),
        ("Prepared", DATE),
        ("Scope", "Next.js website and its local SQLite data store"),
        ("Page target", "60 pages, including front matter and references"),
    ], [1.75, 4.9])
    p = document.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(22)
    run = p.add_run("Prepared from the implemented web application, project notes, and owner-provided catalog.")
    run.italic = True
    run.font.size = Pt(9)
    add_page_break(document)


def add_control(document, doc):
    add_title(document, "DOCUMENT CONTROL", 1)
    add_body(document, "This version records the current website behavior as understood on the preparation date. It is not a legal privacy notice, security certification, production acceptance, or promise that proposed roadmap items are implemented.")
    add_table(document, ["Control", "Description"], [
        ("Document owner", "Sri Samardh business owner (approval required)"),
        ("Prepared by", "Project documentation baseline"),
        ("Version", "1.0 — initial review issue"),
        ("Source baseline", "Next.js website with SQLite and 82 imported CSV entries"),
        ("Change control", "Record proposed changes, rationale, approver, date and affected IDs"),
        ("Approval", "Owner: __________________  Date: __________"),
        ("Technical review", "Reviewer: ________________  Date: __________"),
    ], [1.7, 4.95])
    add_title(document, "How to use this document", 2)
    add_body(document, f"Use the {doc['short']} to align business, delivery and operations. Read the executive requirements first, then use the numbered sections, acceptance evidence and decision register to review each boundary. Items marked as open, proposed or future are not silently treated as delivered.")
    add_body(document, "The page numbering is deliberately organized as a 60-page review pack: cover, control, abstract, contents, lists, glossary and 54 numbered content pages. Update the contents and page fields in Word if the document is substantively edited.")
    add_page_break(document)


def add_abstract(document, doc):
    add_title(document, "ABSTRACT", 1)
    add_body(document, doc["purpose"])
    add_body(document, "The implemented web scope includes customer registration/sign-in, a saved customer profile, protected menu and cart routes, an available-products view, client-side multi-item cart, pickup checkout, server-side price/stock validation, SQLite order persistence, and an owner dashboard. The application stores money as integer paise and keeps order-line snapshots. Customers pay in person at collection; delivery and online payment are not part of this system.")
    add_body(document, "The supplied product catalog is retained as CSV and imported by a one-time migration. The website is a single-host local-SQLite application requiring persistent storage; it is not suitable for an ephemeral serverless filesystem without redesign. Email verification, password reset, customer order history, automated notifications, a confirmed retention policy, and a formal privacy/legal review remain open.")
    add_body(document, "This document separates verified implementation, business expectation, and proposed future work. Owners must confirm the product catalog, opening information, operating policies, production host, privacy terms and backup process before public launch.")
    p = document.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    run = p.add_run("Keywords: ")
    run.bold = True
    p.add_run("small-retail ordering, customer account, SQLite, catalogue, pickup, requirements baseline, local persistence")
    add_page_break(document)


def add_contents(document, doc):
    add_title(document, "TABLE OF CONTENTS", 1)
    add_body(document, "Each chapter begins on the page shown. Page ranges include the six front-matter pages and the 54 topic pages. Headings are numbered for review and change tracking.")
    rows = []
    start = 7
    for chapter, _, topics in doc["chapters"]:
        rows.append((chapter, f"{start}–{start + len(topics) - 1}"))
        start += len(topics)
    rows.extend([
        ("Front matter: cover and document control", "1–2"),
        ("Abstract", "3"),
        ("Contents, figures/tables, glossary", "4–6"),
        ("References and decision register", "58–60"),
    ])
    add_table(document, ["Section", "Page(s)"], rows, [5.7, 0.95])
    add_page_break(document)


def add_lists(document, doc):
    add_title(document, "LIST OF FIGURES AND TABLES", 1)
    figures = doc.get("figures", FIGURES)
    tables = doc.get("tables", TABLES)
    add_title(document, "Figures", 2)
    add_table(document, ["ID", "Title", "Page"], [(a, b, str(c)) for a, b, c in figures], [0.8, 5.0, 0.7])
    add_title(document, "Tables", 2)
    add_table(document, ["ID", "Title", "Page"], [(a, b, str(c)) for a, b, c in tables], [0.8, 5.0, 0.7])
    add_body(document, "Figures are logical document views rendered as editable Word tables. They explain a business or system relationship and are not screenshots of a running environment.")
    add_page_break(document)


def add_definitions(document):
    add_title(document, "ABBREVIATIONS AND DEFINITIONS", 1)
    add_table(document, ["Term", "Meaning"], DEFINITIONS, [1.45, 5.2])
    add_body(document, "Interpretation rule: a product is eligible for cart/order only when both the SQLite stock flag is true and the current price is not null. A cart price is a display snapshot; order creation uses the server database as the price and availability authority.")
    add_page_break(document)


def add_requirement_body(document, doc, chapter_index, page_index, chapter, context, topic):
    short = doc["short"]
    category, name = chapter.split(" ", 1)
    local_number = page_index % 6 + 1
    heading = f"{category}.{local_number} {topic}"
    add_title(document, heading, 2)

    if short == "BRD":
        add_body(document, f"Business focus. {context} This page examines {topic.lower()} as an operating concern, rather than as an isolated screen. The owner must be able to explain who performs the activity, what information is relied upon, what happens when the information is wrong, and how the shop knows the outcome is complete.")
        add_body(document, f"Business requirement BR-{chapter_index + 1:02d}.{local_number:02d}: the website and shop process shall support {topic.lower()} in a way that protects clear customer expectations, accurate prices, accountable staff action and a traceable pickup outcome. Existing behavior is described from source; goals or measures not present in the source are recommendations for owner approval.")
        steps = [
            f"Identify the initiating customer or shop role and the condition that starts {topic.lower()}.",
            "Confirm the authoritative record, business owner and permitted change before staff or the system proceeds.",
            "Complete the action using the approved website workflow; route exceptions to a named person rather than guessing.",
            "Record the observable result and review it against the acceptance measure or open decision.",
        ]
        check = f"Evidence: walk through {topic.lower()} with an owner and one staff representative; retain the reviewed policy, sample screen/API result or signed decision. Acceptance requires an unambiguous owner, correct customer-facing wording, and a documented response when an item, account or order cannot proceed."
        rows = [
            ("Business owner", "Shop owner defines the policy; staff execute only within that policy."),
            ("Customer outcome", "Accurate, understandable status and no misleading promise of delivery or online payment."),
            ("Control point", "Confirm the source record, exception route and evidence before declaring the activity complete."),
        ]
    elif short == "FRD":
        add_body(document, f"Functional intent. {context} This requirement treats {topic.lower()} as a user-visible capability with a clear actor, trigger, input, server-side rule and result. The request must not be accepted solely because a client-side control looks valid; persistence and permissions are decided by the server.")
        add_body(document, f"FR-{chapter_index + 1:02d}.{local_number:02d} — The system shall implement {topic.lower()} for the relevant customer or administrator role, return an explicit success result only after the operation is accepted, and provide a clear validation or conflict response for invalid, unavailable or unauthorized requests.")
        steps = [
            "Actor opens the relevant page or submits the documented action.",
            "Client validates required fields for usability and sends only the identifiers and values needed for the action.",
            "Server authenticates/authorizes the actor, validates bounds and current SQLite state, then returns a defined status.",
            "UI renders the resulting state; on failure it preserves recoverable input and explains the next action.",
        ]
        check = f"Acceptance: exercise the valid path for {topic.lower()}, then repeat with a missing/invalid field, expired or absent session, and conflicting current data. Verify the correct status/message, unchanged database on rejection, and no hidden reliance on a browser-supplied price."
        rows = [
            ("Actor / trigger", "Signed-in customer for shopping; owner/admin session for catalog and order management."),
            ("Rule / response", "Validate on server; persist before success; return explicit 400/401/409/500 class where applicable."),
            ("Verification", "Positive, boundary, unauthorized and conflict tests; inspect both rendered output and SQLite state."),
        ]
    else:
        add_body(document, f"Specification. {context} The system requirement for {topic.lower()} is expressed at the externally observable boundary. The implementation uses Next.js route handlers and server-rendered pages, client-side React state for interactive behavior, and SQLite for durable web data. Treat each statement as a baseline requirement unless explicitly marked proposed.")
        add_body(document, f"SRS-F-{chapter_index + 1:02d}{local_number:02d}: The system shall support {topic.lower()} for the authorized actor and shall validate all authoritative inputs and current records on the server before persistence or confirmation. Invalid, unauthorized, stale or unavailable requests shall return an explicit error and shall not create a partial success.")
        steps = [
            "Define the initiating actor, request fields, session precondition and successful response.",
            "Validate type, format, length, range, authorization and current database state.",
            "Perform the change atomically where multiple records are involved; preserve rollback behavior.",
            "Verify response, persisted state, error path, audit-relevant snapshot and user-visible result.",
        ]
        check = f"Verification method: combine route-level tests with database assertions for {topic.lower()}; verify unauthorized and invalid requests cannot alter state. Performance and availability targets remain proposed until measured on the production host and approved by the owner."
        rows = [
            ("Interface", "Next.js server route/page; JSON request/response where an API is involved."),
            ("Data/control", "SQLite is authoritative for server-side prices, stock, profiles and orders."),
            ("Verification", "Type/format/bounds, authorization, transaction outcome and user-visible result."),
        ]

    add_title(document, "Stepwise flow and verification", 3)
    add_bullets(document, steps, numbered=True)
    add_table(document, ["Dimension", "Baseline interpretation"], rows, [1.55, 5.1])
    add_body(document, check)

    if doc["short"] == "BRD" and page_index in (26, 27):
        catalog = list(csv.DictReader((ROOT / "web" / "data" / "menu-catalog.csv").open(encoding="utf-8-sig")))
        if page_index == 26:
            groups = {}
            for entry in catalog:
                groups.setdefault(entry["category"], []).append(entry)
            add_title(document, "Owner-provided catalog baseline", 3)
            add_table(document, ["Category", "CSV rows", "Listed price / unit"], [
                ("Biscuits", str(len(groups["Biscuits"])), "₹10 per small packet"),
                ("Chocolates", str(len(groups["Chocolates"])), "₹10 per small packet"),
                ("Loose Chocolates", str(len(groups["Loose Chocolates"])), "₹5 per piece"),
                ("Cool Drinks", str(len(groups["Cool Drinks"])), "₹10 or ₹20 per listed pack/bottle"),
                ("Total", str(len(catalog)), "82 rows; source of initial supplied catalog"),
            ], [1.55, 0.8, 4.3])
            add_body(document, "The CSV does not specify bottle millilitres. Keep its pack labels as supplied; do not infer that 'Small Bottle' means a particular volume. Existing catalog products outside these rows are not removed by the import.")
        else:
            beverages = [entry for entry in catalog if entry["category"] == "Cool Drinks"]
            groups = {}
            for entry in beverages:
                key = (entry["price_inr"], entry["unit"], entry["pack_size"])
                groups.setdefault(key, []).append(entry["product_name"])
            rows = [
                (f"₹{price}", unit, pack_size, ", ".join(names))
                for (price, unit, pack_size), names in sorted(groups.items())
            ]
            add_title(document, "Cool-drink CSV price groups", 3)
            add_table(document, ["Price", "Unit", "Pack label", "Products"], rows, [0.7, 0.8, 1.15, 4.0])
            add_body(document, "Each CSV row is a separately selectable product variant. The Campa Cola, Campa Orange and Campa Lemon entries appear at both supplied price points and must remain distinct SKU records. The owner should confirm stock and actual shelf labels before public launch.")

    if doc["short"] == "SRS" and page_index == 24:
        add_title(document, "Core relational entities", 3)
        add_table(document, ["Entity", "Key fields and behavior"], [
            ("categories", "id, unique name/slug, description, display order"),
            ("products", "id, category, name, brand, variant, price_cents, size_variant, unit, stock flag, synonyms"),
            ("customers", "id, unique case-insensitive email, profile, password_hash, created_at"),
            ("orders", "id, customer_id, contact snapshots, status, payment method, total_cents, timestamps"),
            ("order_items", "order_id, product snapshot, quantity, unit_price_cents"),
            ("control tables", "chat/admin/customer rate limits, app_secrets, catalog_migrations"),
        ], [1.35, 5.3])
        add_body(document, "Foreign keys are enabled. Deleting a customer preserves the order while setting its customer_id to NULL; deleting a product preserves its historical line snapshot. Monetary totals are computed from integer paise.")

    if doc["short"] == "FRD" and page_index in (6, 12, 24, 28, 30, 48):
        add_title(document, "Concrete acceptance details", 3)
        detail_rows = {
            6: [("Name", "Required; 1–120 characters"), ("Email", "Valid email; max 254; unique without case sensitivity"), ("Phone", "10–13 digits after normalization"), ("Address", "Required; 5–500 characters"), ("Password", "8–256 characters; confirmation must match")],
            12: [("Password", "Never return password hash in API profile"), ("Session", "Signed HTTP-only cookie; 30-day expiry"), ("Failed attempts", "5 allowed within a 15-minute window per IP/email key"), ("Sign out", "Expire cookie and clear device cart")],
            24: [("Menu", "Show available=true and price is not null"), ("Search", "Name, brand, variant, size, description and synonyms"), ("Category", "Filter by category ID"), ("Price", "Display INR formatted from SQLite paise")],
            28: [("Line key", "Product ID; different pack/price rows remain separate"), ("Quantity", "Integer 1–99 per product"), ("Item count", "Sum of line quantities"), ("Total", "Sum of line price × quantity")],
            30: [("Items", "1–50 distinct lines; quantity 1–99 per line"), ("Notes", "Optional; max 1,000 characters"), ("Payment", "cash_at_pickup or upi_at_pickup"), ("Stock/price", "Read current SQLite values; reject if unavailable")],
            48: [("HTTP 400", "Malformed or invalid input"), ("HTTP 401", "Missing or invalid user/admin session"), ("HTTP 409", "Duplicate email or stale/unavailable order item"), ("HTTP 500/503", "Unexpected server/provider failure; no success-shaped response")],
        }[page_index]
        add_table(document, ["Field / outcome", "Expected behavior"], detail_rows, [1.5, 5.15])

    figure = doc.get("page_figures", {}).get(page_index)
    if figure:
        add_diagram(document, figure[0], figure[1], figure[2], figure[3])
    refs = doc.get("page_refs", {}).get(page_index)
    if refs:
        p = document.add_paragraph()
        p.paragraph_format.space_before = Pt(2)
        r = p.add_run(f"Related evidence: {refs}")
        r.italic = True
        r.font.size = Pt(8)
        r.font.color.rgb = RGBColor.from_string("776F62")


def add_pages(document, doc):
    page_number = 7
    global_index = 0
    for chapter_index, (chapter, context, topics) in enumerate(doc["chapters"]):
        for topic_index, topic in enumerate(topics):
            if page_number > 7:
                add_page_break(document)
            document.add_heading(chapter, level=1) if topic_index == 0 else None
            if global_index == 51:
                add_title(document, "9.4 Glossary and decision interpretation", 2)
                add_body(document, "Use these terms consistently in meetings, acceptance records and defect reports. The business owner retains authority to approve policies; the application implements only the currently defined web workflow. A stock flag means orderable/not orderable and is not an inventory quantity.")
                add_table(document, ["Term", "Project meaning"], DEFINITIONS, [1.45, 5.2])
            elif global_index in (52, 53):
                group = REFERENCES[:6] if global_index == 52 else REFERENCES[6:]
                add_title(document, f"9.{global_index - 47} References and evidence", 2)
                add_body(document, "The following sources underpin the baseline. Internal sources describe project intent and implementation; public standards and platform documentation are background guidance. Re-check external documentation during release planning.")
                add_table(document, ["ID", "Reference"], [(key, f"{name}. {description}") for key, name, description in group], [0.65, 6.0])
                add_body(document, "Status note: citations are not a claim of conformance, certification, or production verification. Obtain owner approval for policies and verify external references at implementation time.")
            else:
                add_requirement_body(
                    document, doc, chapter_index, global_index, chapter, context, topic
                )
            page_number += 1
            global_index += 1


def add_meta(docx, doc):
    props = docx.core_properties
    props.title = f"Sri Samardh {doc['kind']}"
    props.subject = "Customer website and pickup ordering system"
    props.author = "Sri Samardh project documentation"
    props.keywords = "Sri Samardh, requirements, SQLite, pickup ordering"
    props.comments = "60-page review baseline generated from project source and owner-provided catalog."


def build_document(doc):
    document = Document()
    style_document(document, doc)
    add_meta(document, doc)
    add_cover(document, doc)
    add_control(document, doc)
    add_abstract(document, doc)
    add_contents(document, doc)
    add_lists(document, doc)
    add_definitions(document)
    add_pages(document, doc)
    output_path = OUTPUT / doc["file"]
    document.save(output_path)
    return output_path


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    files = [build_document(doc) for doc in (BUSINESS, FUNCTIONAL, SRS)]
    for path in files:
        print(f"{path} ({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
