// Universal Stiknex categories. Every icon gets ONE of these (derived from the set's own category when it has one,
// otherwise from keywords in the icon name/tags). Used for the sidebar filter + counts.
export const CATEGORIES = [
  'Arrows', 'Communication', 'Files & Folders', 'Media & Audio', 'Devices & Hardware', 'Business & Finance',
  'Shopping & Commerce', 'Social & Brands', 'People & Users', 'Health & Medical', 'Food & Drink', 'Travel & Transport',
  'Weather & Nature', 'Animals', 'Maps & Places', 'Buildings & Home', 'Education & Science', 'Security & Privacy',
  'Code & Development', 'Editing & Design', 'Shapes & Symbols', 'Time & Calendar', 'Sports & Games', 'Emoji & Faces',
  'Flags', 'UI & Interface', 'Other',
];

const RULES = [
  ['Flags', /\b(flag|flags)\b/],
  ['Emoji & Faces', /\b(emoji|smile|smiley|face|faces|emoticon|laugh|cry|angry|sad|happy|wink|heart-eyes)\b/],
  ['Arrows', /\b(arrow|arrows|chevron|caret|corner|undo|redo|refresh|rotate|return|forward|backward|expand|collapse|swap|exchange|reply|share|trending|move)\b/],
  ['Communication', /\b(mail|email|envelope|message|messages|chat|comment|inbox|send|phone|call|telephone|voicemail|megaphone|bell|notification|rss|at-sign|speech|bubble|forum)\b/],
  ['Files & Folders', /\b(file|files|folder|folders|document|documents|page|archive|clipboard|paste|copy|cut|attachment|paperclip|zip|pdf|doc|note|notes|book|bookmark|library)\b/],
  ['Media & Audio', /\b(music|audio|video|play|pause|stop|record|camera|photo|image|picture|film|movie|speaker|volume|mic|microphone|headphones|podcast|radio|tv|cast|stream|playlist|gallery)\b/],
  ['Devices & Hardware', /\b(computer|laptop|desktop|monitor|screen|keyboard|mouse|printer|server|database|cpu|chip|memory|usb|battery|plug|wifi|bluetooth|router|tablet|smartphone|mobile|watch|device|devices|hardware|cable|network|cloud)\b/],
  ['Shopping & Commerce', /\b(cart|basket|shopping|bag|store|shop|tag|tags|price|sale|discount|coupon|gift|receipt|barcode|qrcode|checkout|wallet|purchase|buy|order)\b/],
  ['Business & Finance', /\b(money|dollar|euro|coin|coins|bank|credit|card|payment|finance|chart|graph|analytics|stats|report|invoice|briefcase|business|office|calculator|percent|stock|market|growth|profit|budget|trophy|award|medal)\b/],
  ['People & Users', /\b(user|users|person|people|account|profile|group|team|man|woman|child|baby|avatar|contact|contacts|human|identity|id)\b/],
  ['Health & Medical', /\b(health|medical|medicine|pill|pills|hospital|doctor|nurse|heartbeat|stethoscope|syringe|vaccine|virus|bandage|first-aid|pharmacy|dental|tooth|brain|lungs|dna|clinic|wheelchair)\b/],
  ['Food & Drink', /\b(food|drink|coffee|tea|cup|mug|pizza|burger|fruit|apple|banana|cake|cookie|bread|wine|beer|cocktail|restaurant|kitchen|cook|chef|fork|knife|spoon|egg|milk|ice-cream|vegetable|carrot|meat|fish|bottle|dessert|bakery)\b/],
  ['Travel & Transport', /\b(car|bus|train|plane|airplane|flight|ship|boat|bike|bicycle|truck|taxi|rocket|travel|luggage|suitcase|passport|ticket|hotel|subway|metro|scooter|motorcycle|helicopter|anchor|road|traffic|parking)\b/],
  ['Weather & Nature', /\b(sun|moon|star|stars|cloud|clouds|rain|snow|wind|storm|thunder|lightning|weather|temperature|umbrella|rainbow|fog|tree|leaf|flower|plant|grass|forest|mountain|ocean|wave|water|fire|flame|earth|globe-nature|eco|sprout|seed|garden|cactus)\b/],
  ['Animals', /\b(animal|cat|dog|bird|fish|horse|cow|pig|rabbit|bear|lion|tiger|monkey|elephant|bug|insect|butterfly|bee|spider|snake|turtle|duck|owl|paw|bone|pet|whale|dolphin|shark|frog)\b/],
  ['Maps & Places', /\b(map|maps|location|pin|marker|compass|navigation|navigate|gps|direction|directions|route|globe|world|place|geo|street)\b/],
  ['Buildings & Home', /\b(home|house|building|buildings|apartment|door|window|bed|sofa|couch|chair|table|lamp|light|bulb|garage|factory|castle|church|temple|bank-building|city|skyscraper|furniture|bath|shower|toilet|fence)\b/],
  ['Education & Science', /\b(school|education|graduation|student|teacher|class|learn|science|flask|atom|molecule|microscope|telescope|math|formula|physics|chemistry|biology|lab|experiment|pencil-ruler|abacus|knowledge|diploma)\b/],
  ['Security & Privacy', /\b(lock|unlock|key|keys|shield|security|secure|safe|password|fingerprint|eye|privacy|incognito|bug-security|alert|warning|danger|protect|guard|verified|badge|certificate)\b/],
  ['Code & Development', /\b(code|coding|terminal|console|bug|git|github|branch|commit|merge|pull|api|json|html|css|javascript|python|react|node|npm|docker|kubernetes|bracket|braces|command|script|developer|programming|webhook|binary|regex|function)\b/],
  ['Editing & Design', /\b(edit|pen|pencil|brush|paint|palette|color|colour|eraser|crop|layers|layer|align|bold|italic|underline|text|font|type|heading|list|indent|format|scissors|ruler|pipette|eyedropper|bezier|vector|design|draw|sketch|highlight|filter|sliders|adjust)\b/],
  ['Time & Calendar', /\b(clock|time|timer|alarm|calendar|date|schedule|hourglass|history|watch-time|stopwatch|today|week|month|event|reminder|deadline)\b/],
  ['Sports & Games', /\b(sport|sports|ball|football|soccer|basketball|baseball|tennis|golf|game|games|gamepad|controller|dice|chess|puzzle|joystick|trophy-game|dumbbell|gym|fitness|run|running|swim|yoga|boxing|medal-sport|cards|poker)\b/],
  ['Shapes & Symbols', /\b(circle|square|triangle|rectangle|star-shape|hexagon|diamond|polygon|shape|shapes|dot|dots|line|lines|plus|minus|check|checkmark|cross|close|x|infinity|equal|symbol|asterisk|hash|percent-symbol|ellipse|oval)\b/],
  ['UI & Interface', /\b(menu|hamburger|settings|setting|gear|cog|toggle|switch|slider|search|zoom|home-ui|grid|layout|sidebar|panel|dashboard|tab|tabs|dropdown|select|button|checkbox|radio-button|progress|loading|spinner|download|upload|link|external|more|ellipsis|trash|delete|add|remove|info|help|question|ui|interface|cursor|pointer|hand|power|login|logout|signin|signout|sort|view|visible|hidden)\b/],
];

// Map category names that sets ship with (e.g. "Accessibility", "Astronomy") onto our universal list.
const SET_CAT_HINTS = [
  [/access|user|people|person|human|account/i, 'People & Users'],
  [/astro|space|weather|nature|plant|environment|ecology|season|landscape/i, 'Weather & Nature'],
  [/animal|pet|bird|insect|zoo/i, 'Animals'],
  [/build|architect|home|house|furniture|real estate/i, 'Buildings & Home'],
  [/business|finance|money|bank|commerce|office|economy|payment/i, 'Business & Finance'],
  [/shop|store|retail|ecommerce|market/i, 'Shopping & Commerce'],
  [/arrow|direction|navigation/i, 'Arrows'],
  [/communic|mail|message|chat|phone|social/i, 'Communication'],
  [/file|folder|document|office suppl/i, 'Files & Folders'],
  [/media|audio|video|music|photo|camera|entertain/i, 'Media & Audio'],
  [/device|hardware|computer|tech|electronic|network|cloud|database/i, 'Devices & Hardware'],
  [/health|medic|hospital|care|bio/i, 'Health & Medical'],
  [/food|drink|restaurant|kitchen|cook|beverage/i, 'Food & Drink'],
  [/travel|transport|vehicle|car|traffic|aviation/i, 'Travel & Transport'],
  [/map|place|location|geo|city/i, 'Maps & Places'],
  [/school|educat|science|math|chem|physics|lab|learn/i, 'Education & Science'],
  [/secur|privacy|safety|lock/i, 'Security & Privacy'],
  [/code|develop|program|software|web dev/i, 'Code & Development'],
  [/edit|design|draw|text|graphic|art|paint|tool/i, 'Editing & Design'],
  [/time|calendar|date|clock/i, 'Time & Calendar'],
  [/sport|game|fitness|play|leisure|toy/i, 'Sports & Games'],
  [/shape|symbol|math symbol|geometry|sign/i, 'Shapes & Symbols'],
  [/emoji|face|emotion|smiley/i, 'Emoji & Faces'],
  [/flag|country|nation/i, 'Flags'],
  [/ui|interface|control|navigation bar|basic|general|interface/i, 'UI & Interface'],
];

export function categorize({ name, tags = [], setCategory = '', brand = false, emoji = false, flags = false }) {
  if (brand) return 'Social & Brands';
  if (flags) return 'Flags';
  if (emoji) return 'Emoji & Faces';
  const text = ` ${name} ${tags.join(' ')} `.toLowerCase().replace(/[-_]/g, ' ');
  const hay = `${name} ${tags.join(' ')}`.toLowerCase();
  if (setCategory) {
    for (const [re, cat] of SET_CAT_HINTS) if (re.test(setCategory)) return cat;
  }
  for (const [cat, re] of RULES) {
    // allow both whole-token (text) and hyphenated (hay) matches
    if (re.test(text) || re.test(hay)) return cat;
  }
  return 'Other';
}
