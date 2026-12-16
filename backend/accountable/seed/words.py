"""Made-up words for the sample data. None of these organizations is a real company. Websites
and emails use the reserved .example domain, and phone numbers the fictional 555-01xx range.
"""

# The normal data's 25 organizations, across 10 industries.
ORGANIZATIONS: list[tuple[str, str]] = [
    ("Harbor & Finch Logistics", "Logistics & transport"),
    ("Lumen Dental Group", "Healthcare"),
    ("Copperleaf Studios", "Media & marketing"),
    ("Pinewood Academy Trust", "Education"),
    ("Brightwater Credit Union", "Financial services"),
    ("Fernhill Retail", "Retail & e-commerce"),
    ("Orchard Lane Hotels", "Hospitality & travel"),
    ("Northgate Clinics", "Healthcare"),
    ("Redfern Manufacturing", "Manufacturing"),
    ("Saltmarsh Media", "Media & marketing"),
    ("Kestrel Architects", "Professional services"),
    ("Granite Peak Insurance", "Financial services"),
    ("Willow & Vine Markets", "Retail & e-commerce"),
    ("Atlas Freightways", "Logistics & transport"),
    ("Halcyon Bank", "Financial services"),
    ("Ironbridge Engineering", "Manufacturing"),
    ("Kingfisher Travel", "Hospitality & travel"),
    ("Silverline Payments", "Software & IT"),
    ("Crescent Legal LLP", "Professional services"),
    ("Redwood Veterinary", "Healthcare"),
    ("Beacon Freight", "Logistics & transport"),
    ("Summit Outdoor Co.", "Retail & e-commerce"),
    ("Foxglove Pharmacy", "Healthcare"),
    ("Vantage Point Analytics", "Software & IT"),
    ("Juniper Learning", "Education"),
]

# For the large data: a place-like word, then a word that fits the industry.
NAME_STARTS: list[str] = [
    "Alder", "Amberly", "Ashford", "Birchwood", "Bluefin", "Bramble", "Brookfield", "Cedarline",
    "Clearwater", "Cobalt Ridge", "Coldharbour", "Dovetail", "Driftwood", "Elmstead", "Emberly",
    "Evergreen", "Fairmead", "Falconbrook", "Fernbank", "Glenmore", "Goldcrest", "Greystone",
    "Harrowgate", "Hawthorn", "Heronsgate", "Hollybank", "Inkwell", "Ivydale", "Kelso",
    "Kingsmead", "Larkspur", "Linden", "Lowfield", "Maplecroft", "Marlow", "Meadowbank",
    "Millbrook", "Moorgate", "Nettlebed", "Northfield", "Oakmont", "Osprey", "Pebblebrook",
    "Quarry Hill", "Ravensworth", "Riverside", "Rosemount", "Sablewood", "Sandpiper", "Stonegate",
    "Sweetwater", "Thistledown", "Thornbury", "Upland", "Verdant", "Wexcombe", "Westbrook",
    "Whitlow", "Windmere", "Yarrow",
]

NAME_ENDS: dict[str, list[str]] = {
    "Software & IT": ["Analytics", "Software", "Systems", "Data", "Labs", "Digital"],
    "Financial services": ["Credit Union", "Bank", "Payments", "Capital", "Insurance", "Wealth"],
    "Healthcare": ["Clinics", "Health Partners", "Dental Group", "Pharmacy", "Veterinary", "Medical"],
    "Manufacturing": ["Manufacturing", "Engineering", "Industries", "Fabrication", "Works"],
    "Retail & e-commerce": ["Retail", "Markets", "Outfitters", "Supply", "Goods"],
    "Education": ["Academy Trust", "Schools", "Learning", "College", "Institute"],
    "Professional services": ["Legal LLP", "Architects", "Consulting", "Partners", "Accountants"],
    "Logistics & transport": ["Logistics", "Freight", "Freightways", "Transport", "Shipping"],
    "Media & marketing": ["Media", "Studios", "Creative", "Marketing", "Press"],
    "Real estate & construction": ["Realty", "Builders", "Housing Trust", "Properties", "Construction"],
    "Energy & utilities": ["Energy", "Power", "Utilities", "Solar", "Water"],
    "Hospitality & travel": ["Hotels", "Travel", "Coffee Roasters", "Hospitality", "Resorts"],
    "Non-profit": ["Foundation", "Trust", "Alliance", "Community Fund"],
    "Public sector": ["County Council", "City Services", "Public Library", "Transit Authority"],
    "Other": ["Co.", "Group", "Collective", "Holdings"],
}

ORGANIZATION_NOTES: list[str] = [
    "Prefers invoices by email at the start of each month.",
    "Head office moved last spring. Ask for the new address before sending anything by post.",
    "Buying decisions go through a committee that meets every second Tuesday.",
    "Uses a competitor for reporting today. Their contract ends in the summer.",
    "Long-standing customer. Very responsive to email, slower by phone.",
    "Introduced by a customer at a trade show.",
]

FIRST_NAMES: list[str] = [
    "Aisha", "Amara", "Ben", "Chloe", "Clara", "Daniel", "Elena", "Ethan", "Felix", "Grace",
    "Hannah", "Iris", "Ivy", "Jonah", "Julia", "Kofi", "Lena", "Leo", "Marcus", "Mateo",
    "Maya", "Nadia", "Owen", "Peter", "Priya", "Rafael", "Ravi", "Sam", "Sofia", "Theo",
    "Tom", "Victor", "Adele", "Bruno", "Carmen", "Dmitri", "Esme", "Farah", "Gideon", "Helena",
    "Isaac", "Jasmine", "Kenji", "Lucia", "Malik", "Nora", "Oscar", "Paloma", "Quinn", "Rosa",
    "Simone", "Tariq", "Uma", "Vera", "Wes", "Xavier", "Yara", "Zane", "Anika", "Callum",
    "Delia", "Emil", "Freya", "Hugo", "Ingrid", "Jamal", "Keira", "Luca", "Mira", "Nikhil",
    "Olivia", "Pavel", "Rhea", "Stefan", "Talia", "Ulrich", "Valentina", "Wren", "Yusuf", "Zara",
]

LAST_NAMES: list[str] = [
    "Rahman", "Nwosu", "Carter", "Dubois", "Jensen", "Kovacs", "Duarte", "Brooks", "Adeyemi", "Liu",
    "Osei", "Novak", "Chen", "Pierce", "Moreau", "Mensah", "Hart", "Fischer", "Webb", "Ruiz",
    "Goldberg", "Petrov", "Brandt", "Lindqvist", "Raman", "Costa", "Menon", "Okafor", "Marin", "Grant",
    "Achebe", "Hale", "Abbott", "Bianchi", "Castillo", "Dalton", "Eriksen", "Fontaine", "Gallagher",
    "Hughes", "Ibrahim", "Jovanovic", "Kaur", "Lambert", "Moreno", "Nakamura", "O'Neill", "Park",
    "Quintero", "Rossi", "Sato", "Thornton", "Ueda", "Vasquez", "Whitfield", "Yilmaz", "Zielinski",
    "Ahmed", "Bauer", "Coleman", "Delgado", "Ellis", "Ferreira", "Gupta", "Hoffman", "Iqbal",
    "Kowalski", "Larsen", "Mahler", "Nolan", "Ortega", "Patel", "Reyes", "Schultz", "Tanaka",
]

JOB_TITLES: list[str] = [
    "Head of Operations", "Finance Director", "IT Manager", "Chief Technology Officer",
    "Operations Manager", "Procurement Lead", "Practice Manager", "Office Manager", "Head of Data",
    "Sales Director", "Marketing Director", "Customer Success Lead", "Systems Administrator",
    "Head of IT", "Managing Partner", "Chief Financial Officer", "Product Manager",
    "Training Coordinator", "Facilities Manager", "Head of Learning", "Clinic Director",
    "Logistics Manager", "Store Operations Lead", "General Manager", "Business Analyst",
    "Data Engineer", "HR Director", "Compliance Officer", "Owner", "Chief Operating Officer",
]

DEAL_NAMES: list[str] = [
    "Annual platform subscription", "Onboarding package", "Premium support renewal",
    "Analytics add-on", "Data warehouse assessment", "Enterprise licence", "Integration workshop",
    "Licence expansion", "Multi-year platform agreement", "Onboarding and training", "Pilot project",
    "Platform migration", "Reporting module", "Security review service", "Support plan upgrade",
    "Team licences, 15 seats", "Team licences, 25 seats", "Team licences, 40 seats", "Training days",
    "Workflow automation", "Customer portal build", "Data migration", "API access tier",
]

# Descriptions for activities. {first} is a person's first name, {deal} a deal's name in lower
# case and {org} an organization's name.
DESCRIPTIONS: dict[str, list[str]] = {
    "note": [
        "{first} asked for two references from similar companies.",
        "Budget for the {deal} is approved for next quarter.",
        "{first} prefers quarterly billing.",
        "Legal is reviewing the order form.",
        "{org} is comparing us with two other suppliers.",
        "The renewal decision moves to their board meeting.",
        "{first} wants onboarding to start before the end of the month.",
        "Security questionnaire came back with no issues.",
        "{first} mentioned they're hiring three more analysts next year.",
        "Their current contract with another supplier ends in March.",
    ],
    "call": [
        "Call with {first} about the {deal}.",
        "Discovery call with {first}.",
        "Checked in with {first} on next steps.",
        "Walked {first} through the pricing.",
        "Call about the revised terms. {first} needs sign-off from finance.",
        "{first} called with questions about data migration.",
        "Short call: {first} is out until next week.",
    ],
    "email": [
        "Sent {first} the proposal for the {deal}.",
        "Sent the updated licence terms.",
        "Emailed {first} the case study.",
        "Shared the implementation plan with {first}.",
        "Sent the order form for signature.",
        "Answered {first}'s questions about support hours.",
        "Sent {first} a summary of the demo.",
    ],
    "meeting": [
        "Demo of the {deal} for {first}'s team.",
        "Kick-off meeting with {first}.",
        "Quarterly review with {first}.",
        "Workshop at {org} on reporting needs.",
        "Pricing review with {first} and their finance lead.",
        "Final terms review with {first}.",
    ],
}

# Activities with a follow-up read as the task to do next (detail 11).
FOLLOW_UP_DESCRIPTIONS: dict[str, list[str]] = {
    "note": [
        "Prepare the renewal summary for {first}",
        "Draft the statement of work for the {deal}",
        "Get the security answers ready for {org}",
    ],
    "call": [
        "Call {first} about the revised support terms",
        "Check {first} has the signed order form",
        "First call with {first} about the {deal}",
        "Call {first} to confirm the start date",
    ],
    "email": [
        "Send {first} the reporting module demo recording",
        "Send {first} the revised licence quote",
        "Share the case study with {first}",
        "Email {first} the onboarding checklist",
    ],
    "meeting": [
        "Book the security workshop with {first}'s team",
        "Plan the kick-off with {first}",
        "Final terms review with {first}",
        "Set up the quarterly review with {first}",
    ],
}
