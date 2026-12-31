/* Bleak Forest Engine – Dice Roller
   Needs the markup in dice-roller.html (ids: tray, results, history, wyrd, modifier, bam, roll,
   d20-count, d6-count, and the data-step / data-preset buttons) and images/BFSigil-dice.png.

   The sigil image is white on a transparent background. It is used as an SVG mask, so the
   sigil is drawn in whatever colour the die's ink is (dark on bone dice, cream on the Wyrd die).
   To change its colour, change --ink / --wyrd-ink in CSS/dice-roller.css.

   Danger Die rolls (any roll with the Wyrd die ticked) are read in full: Special Events, the
   Still Watch table and the encounter tables are rolled automatically, and every result links
   back to its rule on the site. Encounters with creatures also roll Disposition (2d6) and
   Behaviour (d20), as in Actions, Encounters & Mishaps. Mindless creatures (the Mindless trait in
   the Creature Compendium) keep the disposition they roll: Guile cannot affect them.
   "Inside an Ordeal's footprint" applies the Fated Road changes to the Danger Die, and the Omen,
   Setback and Doom save buttons follow the Order of Play. The tables below copy the site's text;
   if you change a table on the site, change it here too. */

// ----- Dice Roller -----
(function () {
    const SIGIL_SRC = 'images/BFSigil-dice.png';
    const SIGIL_MASK_ID = 'bf-sigil-mask';
    const LIMITS = { d20: [0, 3], d6: [0, 6] };
    const state = { d20: 1, d6: 0 };
    const BAM_NAMES = { 10: 'Easy', 13: 'Average', 16: 'Difficult', 19: 'Challenging', 22: 'Formidable', 25: 'Inconceivable' };

    const el = id => document.getElementById(id);
    const tray = el('tray'), results = el('results'), history = el('history');
    const wyrdBox = el('wyrd'), modInput = el('modifier'), bamSelect = el('bam'), rollBtn = el('roll');

    // If the sigil image can't load, the 1 face falls back to a numeral / single pip.
    let sigilOK = false;
    const probe = new Image();
    probe.onload = () => { sigilOK = true; };
    probe.src = SIGIL_SRC;

    // One shared mask holding the sigil; each die face fills a box through it with its ink colour.
    // maskContentUnits="objectBoundingBox" stretches the image over whatever box uses the mask.
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    defs.setAttribute('width', '0'); defs.setAttribute('height', '0');
    defs.setAttribute('aria-hidden', 'true');
    defs.style.position = 'absolute';
    defs.innerHTML = `<defs><mask id="${SIGIL_MASK_ID}" maskContentUnits="objectBoundingBox" mask-type="luminance">
        <image href="${SIGIL_SRC}" x="0" y="0" width="1" height="1" preserveAspectRatio="xMidYMid meet"/></mask></defs>`;
    document.body.appendChild(defs);

    // Fair rolls from the browser's cryptographic random source
    function roll(sides) {
        const buf = new Uint32Array(1), limit = Math.floor(0x100000000 / sides) * sides;
        do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
        return (buf[0] % sides) + 1;
    }

    // ---- SVG faces ----
    const PIPS = { 1: [[50,50]], 2: [[28,28],[72,72]], 3: [[28,28],[50,50],[72,72]],
                   4: [[28,28],[72,28],[28,72],[72,72]], 5: [[28,28],[72,28],[50,50],[28,72],[72,72]],
                   6: [[28,26],[72,26],[28,50],[72,50],[28,74],[72,74]] };

    // The Bleak Forest sigil in a size×size box at (x, y), painted in the given colour
    function sigil(x, y, size, colour) {
        return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${colour}" mask="url(#${SIGIL_MASK_ID})"/>`;
    }

    function d6Svg(v, wyrd) {
        const face = wyrd ? 'var(--wyrd)' : 'var(--bone)', shade = wyrd ? 'var(--wyrd-shade)' : 'var(--bone-shade)';
        const ink = wyrd ? 'var(--wyrd-ink)' : 'var(--ink)', edge = wyrd ? '#2a0808' : 'var(--edge)';
        let inner;
        if (v === 1 && sigilOK) inner = sigil(18, 18, 64, ink);
        else inner = PIPS[v].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${v === 1 ? 10 : 8}" fill="${ink}"/>`).join('');
        return `<svg viewBox="0 0 100 100" role="img" aria-label="d6 showing ${v}">
            <rect x="5" y="9" width="90" height="88" rx="16" fill="${shade}"/>
            <rect x="5" y="3" width="90" height="88" rx="16" fill="${face}" stroke="${edge}" stroke-width="2.5"/>
            <g transform="translate(0,-3)">${inner}</g></svg>`;
    }

    function d20Svg(v) {
        const hex = '50,2 93,26 93,74 50,98 7,74 7,26';
        const tri = '50,22 81,72 19,72';
        const facets = [
            ['50,2 93,26 50,22', 0.10], ['50,2 7,26 50,22', 0.04], ['93,26 81,72 50,22', 0.16],
            ['7,26 19,72 50,22', 0.12], ['93,26 93,74 81,72', 0.24], ['7,26 7,74 19,72', 0.20],
            ['93,74 50,98 81,72', 0.30], ['7,74 50,98 19,72', 0.27], ['19,72 81,72 50,98', 0.22]
        ].map(([pts, a]) => `<polygon points="${pts}" fill="#000" fill-opacity="${a}"/>`).join('');
        let inner;
        if (v === 1 && sigilOK) inner = sigil(27, 25, 46, 'var(--ink)');  // sits inside the d20's front triangle
        else inner = `<text x="50" y="62" text-anchor="middle" font-size="${v > 9 ? 21 : 24}" font-weight="bold"
                        font-family="Georgia, 'Times New Roman', serif" fill="var(--ink)">${v}</text>`;
        return `<svg viewBox="0 0 100 100" role="img" aria-label="d20 showing ${v}">
            <polygon points="${hex}" fill="var(--bone)"/>${facets}
            <polygon points="${tri}" fill="var(--bone)" stroke="var(--edge)" stroke-width="1.5" stroke-linejoin="round"/>
            <polygon points="${hex}" fill="none" stroke="var(--edge)" stroke-width="2.5" stroke-linejoin="round"/>
            <g stroke="var(--edge)" stroke-width="1.2" stroke-opacity="0.7">
                <line x1="50" y1="22" x2="50" y2="2"/><line x1="50" y1="22" x2="93" y2="26"/><line x1="50" y1="22" x2="7" y2="26"/>
                <line x1="81" y1="72" x2="93" y2="26"/><line x1="81" y1="72" x2="93" y2="74"/><line x1="81" y1="72" x2="50" y2="98"/>
                <line x1="19" y1="72" x2="7" y2="26"/><line x1="19" y1="72" x2="7" y2="74"/><line x1="19" y1="72" x2="50" y2="98"/>
            </g>${inner}</svg>`;
    }

    // ======================================================================
    // ---- Rules data (copied from the site; keep in step with it) ----
    // ======================================================================
    const DD = 'Danger-dice-and-encounter-tables.html';
    const AE = 'action&amp;encounters.html';
    const CC = 'creature-compendium.html';
    const FL = 'forage-loot-tables.html';
    const CORE = 'Bleak-Forest-Core.html';
    const link = (href, text) => `<a href="${href}">${text}</a>`;

    // Creature name -> Creature Compendium anchor. Most follow the compendium's slug pattern;
    // the exceptions are listed here.
    const CREATURE_IDS = {
        'Boggart': 'fae-boggart', 'Bleak hound': 'bleak-hound', 'Hag Coven (Three)': 'hag',
        'Elemental (Elder)': 'elementals', 'The Wild Hunt': 'wild-hunt-rider', 'Wild Hunt': 'wild-hunt-rider',
        'Forest Giant': 'giant-forest'
    };
    const slug = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const creatureHref = name => `${CC}#${CREATURE_IDS[name] || slug(name)}`;

    const COMMON_I = ['Animal, Small (Cat)', 'Animal, Small (Fox)', 'Animal, Small (Owl)', 'Animal, Small (Raven)',
        'Animal, Small (Serpent)', 'Animal, Small (Toad)', 'Animal, Medium (Boar)', 'Animal, Medium (Large Bat)',
        'Animal, Medium (Large Cat)', 'Animal, Medium (Large Centipede)', 'Animal, Medium (Giant Rat)',
        'Animal, Medium (Giant Spider)', 'Animal, Medium (Wolf)', 'Animal, Large (Black Bear)', 'Animal, Large (Brown Bear)',
        'Animal, Large (Insect Swarm)', 'Animal, Large (Giant Frog)', 'Animal, Large (Giant Snake)',
        'Animal, Huge (Giant Beetle)', 'Demon (Imp)'];
    const COMMON_II = ['Fae (Brownie)', 'Fae (Changeling)', 'Fae (Dwarf)', 'Fae (Elf)', 'Fae (Fairy)', 'Fae (Goblin)',
        'Harpy', 'Lambent Moth', 'Wildings', 'Apparition', 'Draugr', 'Ghoul', 'Skeleton', 'Zombie', 'Boggart', 'Ratling',
        'Berserker', 'Carrion Crowe', 'Dark Walker', 'Fungal Folk'];
    const UNCOMMON = ['Animal, Large (Dire Wolf)', 'Animal, Large (Giant Boar)', 'Animal, Large (Sabretooth Cat)',
        'Animal, Huge (Cave Bear)', 'Demon (Cambion)', 'Demon (Hellhound)', 'Elemental (Gnome)', 'Elemental (Salamander)',
        'Elemental (Sylph)', 'Elemental (Undine)', 'Fae (Barghest)', 'Fae (Sidhe Cat)', 'Abomination Ape', 'Bleak hound',
        'Hag', 'Moth Folk', 'Troll', 'Warg', 'Shade', 'Wight'];

    // Rare encounters: [from, to, name, compendium?, note, optional sub-roll]
    const RARE = [
        [1, 1, 'Dragon (Young)', true, `Quest/Lore: It has taken something from a dead traveller: a letter, a name, a sealed vial. It does not understand what it has. The thing can stand in for one Relic Fragment of a Major Ordeal on the road, but never for a Thread. <strong>How:</strong> <em>Lore:</em> offer a Fragment, a secret or a True Name and make the <a href="Danger-dice-and-encounter-tables.html#rare-lore">Lore trade</a> check, with its Anima score (14) as the BAM!. <em>Quest:</em> it names a curiosity for its hoard, something it has heard of but never seen: a crown, a reliquary, a clockwork, a star-chart or the like, worth 10gp or more. It lies within a day’s travel, in a ruin, a lord’s strongroom or another creature’s lair (the Narrator chooses, or roll 1d6: 1–2, 3–4, 5–6). Getting it is 1 to 3 steps, each a check or a scene; bring it within 1d6 days. Coin will not do: it hoards what it does not understand. <strong>Reward:</strong> The traveller’s thing, given freely. If no Ordeal on the road needs a Relic Fragment, it holds one true answer instead (as reward 4). A completed Quest pleases it more: also a roll on the Rewards table. <strong>Cost:</strong> A failed trade loses what you offered. A missed Quest, or any try at taking the thing, and it attacks; after that, the next Rare result in this Overland hex is the dragon again, and it is Hostile.`],
        [2, 2, 'Demon (Greater)', true, `Test: It is not hunting you, but it has noticed you. It makes one offer: the Resonant True Name of a Tier I entity (never its own). The offer sounds reasonable. There is no walking away once it has spoken: the Test is the choice, made on the spot. <strong>How:</strong> <em>Refuse:</em> the players choose who speaks the refusal; that character makes a Doom save, and it leaves. <em>Accept:</em> it is a <a href="doom-and-boon.html#earning-boon">Temptation</a>: whoever accepts makes a Doom save, and earns a Boon Point as any Temptation does. <strong>Reward:</strong> If you accept, the True Name, at once. <strong>Cost:</strong> Accepting costs more: the demon wants an errand run, a <a href="Danger-dice-and-encounter-tables.html#rare-quest">Quest</a> of 1 to 3 steps within 1d6 days that you would not do for anyone else: carry a sealed thing, open a door, bring someone to a crossroads. Until it is done, its attention makes the party <a href="Danger-dice-and-encounter-tables.html#at-risk">At Risk</a>. Done, it leaves you be. Fail or abandon it and the demon collects: every character makes a Doom save, and the True Name is taken back from memory.`],
        [3, 3, 'Lych', true, `Lore: It is occupied with a ritual and will not trade. It will not notice you if you do not disturb the circle. Its ritual has to be read instead. <strong>How:</strong> One character studies the circle from outside: an Occultism check (Spiritus modifier + Occultism rank) at Challenging (19). <strong>Reward:</strong> What the ritual reveals: a sealed location, a forgotten history or a Fragment (as reward 4 in the table below). Succeed with style and you also learn a True Name the ritual speaks. <strong>Cost:</strong> With a failure, you learn nothing. A natural 1, or a failure by 5 or more, disturbs the circle, and so does stepping inside it or attacking: the Lych turns on you at once. Fight or flee (see <a href="Pursuit-and-Evade.html#quick-chase">Quick Chase</a>).`],
        [4, 4, 'Hag Coven (Three)', true, `Quest: They have a task only the living can complete. It will involve a place you should not go, a person you should not disturb, or a thing you should not touch. They do not cheat, but they interpret narrowly. <strong>How:</strong> The task: 1 to 3 steps, each a check or a scene, within 1d6 days. <strong>Reward:</strong> One genuine, unambiguous favour (as reward 5 in the table below). <strong>Cost:</strong> Fail or abandon the task and they take their due: whoever agreed to it loses 1 Doom, and the Coven is Hostile from then on.`],
        [5, 5, 'Elemental (Elder)', true, `Test: The elder elemental has a grievance: something was taken from it, or its domain was violated. It does not speak in words. <strong>How:</strong> Understand what it wants: a Wits check at Challenging (19), or an Occultism check at Difficult (16). On a success you see what must be done, and can put it right here in one Watch: return what was taken, clear what was fouled, or make the rite it asks for. <strong>Reward:</strong> Safe passage, and a roll on the Rewards table. <strong>Cost:</strong> Fail, or ignore it, and the terrain itself turns hostile for 1d3 Watches in this Overland hex: +1 die to the Danger Die pool, and navigation checks one step harder.`],
        [6, 7, 'The Wild Hunt', true, `Test: Roll 1d6. On 1–4 the Hunt passes: its quarry is elsewhere, and you may watch it go, with nothing gained or lost. On 5–6 the quarry is near you, and the Hunt will reach it in 1d3 rounds. Choose one, then make the check. <strong>How:</strong> <em>Assist:</em> a Combat or Wiles check at Difficult (16) to turn the quarry towards the riders. <em>Impede:</em> you become the new quarry; run a <a href="Pursuit-and-Evade.html#quick-chase">Quick Chase</a> at Challenging (19). <em>Flee:</em> see <a href="Pursuit-and-Evade.html#pursuit-and-evasion">Pursuit and Evasion</a>; no reward and no cost if you get away. <strong>Reward:</strong> <em>Assist:</em> a roll on the Rewards table, but you are bound to the Hunt’s debt: once, later, the Narrator may call on you to ride with it. <em>Impede and escape:</em> the quarry’s thanks, a roll on the Rewards table. <strong>Cost:</strong> <em>Assist and fail:</em> the Hunt counts you as part of the quarry: run the chase as if you had impeded it. <em>Caught:</em> each character takes 1d6+1 damage, and the Hunt rides on.`,
            () => { const r = roll(6); if (r <= 4) return `1d6 = ${r}: the Hunt passes. The quarry is elsewhere; you may watch.`;
                    const n = roll(3); return `1d6 = ${r}: the quarry is near you. The Hunt reaches it in <strong>${n}</strong> round${n > 1 ? 's' : ''} (1d3). Assist, impede, or flee.`; }],
        [8, 9, 'Fae Lord (Sidhe Noble)', true, `Quest/Test/Lore: The Fae Lord has noticed you and will not be unnoticed in return. It demands a service, a wager or a secret: your choice. It will accept your terms if they are interesting enough, and you must name your stake before it agrees. <strong>How:</strong> <em>A service</em> is a Quest: 1 to 3 steps within 1d6 days. <em>A wager</em> is a Test: a contest of the Lord’s choosing, settled with one Guile check with its Anima score as the BAM!. <em>A secret</em> is Lore: the trade check, with a secret of your own as the offer. <strong>Reward:</strong> A service or a won wager earns a specific, binding favour (as reward 5). A secret buys a secret: one true answer (as reward 4). <strong>Cost:</strong> A failed trade loses the secret you offered. A lost wager costs the stake you named. Breaking your word, or abandoning the service, brings a permanent consequence of the Lord’s choosing: a True Name forgotten, a voice lost at midnight, Minor Disadvantage for ever on one kind of roll.`],
        [10, 10, 'Bleak Leviathan', false, `Test: Too vast to fight. It passes through the hex like weather. In its wake something has changed (roll 1d6: 1–3 a way opens, and crossing this Overland hex needs no navigation check and takes half the time for the rest of the session; 4–6 a way closes, and you must go round). Something is left behind. <strong>How:</strong> A Wits check at Difficult (16) to find it before the Forest reclaims it. The search takes the rest of the Watch. <strong>Reward:</strong> What it left: a roll on the Rewards table. <strong>Cost:</strong> The Watch is spent, and something that follows in its wake finds you instead: your next Danger Die roll adds 1 die.`,
            () => { const r = roll(6); return r <= 3 ? `1d6 = ${r}: a way opens. Crossing this Overland hex needs no navigation check and takes half the time for the rest of the session.` : `1d6 = ${r}: a way closes. You must go round.`; }],
        [11, 12, 'Revenant (Named Dead)', true, `Quest: Roll 1d6. On 1–3 it is hunting you, for something you did or someone you are. On 4–6 it is someone from your past. Either way, it will tell you why if you ask before it moves. It remembers everything. <strong>How:</strong> Ask, and it names what would let it rest: amends made, a debt paid, its unfinished business done, its name carried home. 1 to 3 steps, within 1d6 days. It follows at a distance while you work. <strong>Reward:</strong> It rests, and leaves a roll on the Rewards table. <strong>Cost:</strong> If you refuse, fail or abandon it, or attack before asking, it fights. Driven off, it comes back: the next Rare result anywhere is the Revenant again, until it is laid to rest.`,
            () => { const r = roll(6); return r <= 3 ? `1d6 = ${r}: it is hunting you, for something you did or someone you are.` : `1d6 = ${r}: it is someone from your past.`; }],
        [13, 14, 'Wyvern', true, `Test: Territorial but not mindless. It circles before it commits. <strong>How:</strong> A Wits or Guile check at Difficult (16) to turn its attention before it dives. <strong>Reward:</strong> It breaks off, marks this hex as claimed and leaves. This location is safe from Wyverns once, and you see where it roosts: a Watch’s climb to the roost (a Corpus check at Average (13)) finds the remains of its other visitors, a roll on the Rewards table. <strong>Cost:</strong> It attacks from altitude, with Moderate Advantage on its first strike.`],
        [15, 16, 'Forest Giant', true, `Quest/Lore: It has something: a body it found, a carved object, a trapped creature it does not know what to do with. It does not lie. It is not subtle. <strong>How:</strong> <em>Quest:</em> it wants food or something impressive in trade for what it has; it names the thing, to be brought within 1d6 days. <em>Lore:</em> it answers one direct question about the terrain it patrols. In place of a Fragment, secret or True Name it will take tribute of at least 1sp in food or valuables, with no check. <strong>Reward:</strong> <em>Quest:</em> the thing it has: a roll on the Rewards table, which is what the body carried, what the carving holds or what the freed creature owes you. <em>Lore:</em> the true answer (as reward 4). <strong>Cost:</strong> Cheat it, mock it or try to take what it has, and it is Hostile: it throws rocks first and talks never.`],
        [17, 18, 'Draconic Worm', true, `Test: Subterranean tremors come before it. <strong>How:</strong> A Wits check at Average (13) to feel it coming. If you do, choose: flee (see <a href="Pursuit-and-Evade.html#pursuit-and-evasion">Pursuit and Evasion</a>); lure it away from the path (a Wits check at Difficult (16), with Survival Focus Advantage, costs 1 Watch); or collapse its tunnel (1 Uncommon component and a Wits check at Difficult (16): it seals the path behind you for good). <strong>Reward:</strong> <em>Lure:</em> it sheds as it turns, leaving one Rare component. <em>Collapse:</em> the fall opens a roll on the Rewards table. <strong>Cost:</strong> Miss the tremors, or fail to lure or collapse, and it erupts beneath you: it has surprise, and each character makes a Corpus save at Average (13) or takes 1d6 damage and falls prone.`],
        [19, 19, 'Fen Wytch', false, `Lore: She carries a thread. It connects to something in your past that you have not thought about in a long time. She will not speak first. <strong>How:</strong> No check. Speak to her and she answers one question with absolute truth, then asks one in return. Your answer is your offer: a secret, which the Narrator may use against you later. <strong>Reward:</strong> The true answer (as reward 4). Your answer becomes part of the pattern; she will not tell you what it means. <strong>Cost:</strong> Refuse her question, or lie, and the thread snaps: the asker loses 1 Doom, and her answer turns to nothing in your memory.`],
        [20, 20, 'The Forest Itself', false, `Test: The Forest exercises its will. Trees shift, paths close, and the hex reshapes over 1d3 Watches. <strong>How:</strong> A Wits check at Difficult (16) each Watch to hold your bearings, with Survival Focus Advantage. <strong>Reward:</strong> If your successes match or beat your failures, you find a landmark not on any map: something the Forest wants you to see, and a roll on the Rewards table. <strong>Cost:</strong> If failures outnumber successes, you are displaced to a random adjacent Overland hex and are lost (see <a href="Terrain.html#getting-lost">Getting Lost</a>).`,
            () => { const n = roll(3); return `The hex reshapes over <strong>${n}</strong> watch${n > 1 ? 'es' : ''} (1d3). Make a Wits check (Difficult 16) each watch.`; }]
    ];

    // Special Events by tier: [event, description, optional sub-roll returning {html, encounter?}]
    const lootRoll = (parts) => () => ({ html: parts.map(([dice, table, id]) => {
        const n = dice ? roll(dice) : 1;
        return `Roll <strong>${n}</strong> time${n > 1 ? 's' : ''}${dice ? ` (1d${dice})` : ''} on ${link(`${FL}#${id}`, table)}`;
    }).join('; ') + '.' });
    const savesRoll = tier => () => { const r = roll(6);
        return { html: `1d6 = ${r}: all saves are at <strong>${tier} ${r <= 3 ? 'Advantage' : 'Disadvantage'}</strong> for the next hour (see ${link(CORE + '#advantage-and-disadvantage', 'Advantage and Disadvantage')}).` }; };
    // Wanderers step down: on 1-3 on a d6 they come from one tier lower than the Special Event.
    const stepDown = (own, lower) => { if (!lower) return { who: own, note: '' };
        const s = roll(6);
        return s <= 3 ? { who: lower, note: ` (step-down 1d6 = ${s}: one tier lower)` } : { who: own, note: ` (step-down 1d6 = ${s}: the event's own tier)` }; };
    const alchemistOr = (alch, other, otherHref, alchLower, otherLower) => () => { const r = roll(6);
        if (r <= 3) { const w = stepDown(alch, alchLower);
            return { html: `1d6 = ${r}: ${link(DD + '#Alchemist', w.who)}${w.note}. Roll disposition as normal, but treat Hostile as Wary: the Alchemist avoids fights and leaves rather than attacks.`, encounter: { name: w.who, alchemist: true } }; }
        const w = stepDown(other, otherLower);
        return { html: `1d6 = ${r}: ${otherHref ? link(otherHref, w.who) : w.who}${w.note}.`, encounter: { name: w.who } }; };
    const wanderer = (smith, trader, smithLower, traderLower) => () => { const r = roll(6);
        const [own, lower, href, page] = r <= 3 ? [smith, smithLower, '#Smith', 'The Smith'] : [trader, traderLower, '#Trader', 'The Trader'];
        const w = stepDown(own, lower);
        return { html: `1d6 = ${r}: a ${link(DD + href, w.who)}${w.note} (see ${page}).`, encounter: { name: w.who, alchemist: true } }; };
    const OMEN = 'If an Ordeal is Prepared, the nearest Prepared Ordeal begins (timing per its Omen). If you are outside its footprint, you hear of it as a Rumour, and its Ruin die is not set until you enter the footprint. Otherwise, reveal the type of the nearest Ordeal’s next missing Fragment.';
    const omenLinks = ` See ${link('ordeals.html#fragments-preparation-and-omens', 'Fragments, Preparation, and Omens')}.`;
    const SPECIAL = {
        Minor: [
            ['Wanderer (Smith/Trader)', 'Roll 1d6: 1–3 a Smith, 4–6 a Trader. Up to Common items.', wanderer('Tinker', 'Pedlar')],
            ['Magic Spring', 'All saves are at Moderate (roll d6) Advantage (1-3) disadvantage (4-6) for the next hour.', savesRoll('Moderate')],
            ['Loot Cache 1', 'Roll 1d3 times on the Loot I table.', lootRoll([[3, 'Loot I', 'loot-i']])],
            ['Alchemist/Bandits', 'Roll 1d6: 1–3: Wandering Alchemist; 4–6: Bandits.', alchemistOr('Wandering Alchemist', 'Bandits', DD + '#Bandit')],
            ['Glimpse', 'See into the next Sub Hex.'],
            ['Sisters’ Omen', OMEN + omenLinks]
        ],
        Moderate: [
            ['Wanderer (Smith/Trader)', 'Roll 1d6: 1–3 a Smith, 4–6 a Trader. Up to Uncommon items; on 1–3 on a step-down d6, a Tinker or Pedlar instead.', wanderer('Journeyworker Smith', 'Carter', 'Tinker', 'Pedlar')],
            ['Magic Fountain', 'All saves are at Major (roll d6) Advantage (1-3) disadvantage (4-6) for the next hour. This hex remains on the map during a recursion.', savesRoll('Major')],
            ['Loot Cache 2', 'Roll 1d3 on Loot I and 1d2 on Loot II tables.', lootRoll([[3, 'Loot I', 'loot-i'], [2, 'Loot II', 'loot-ii']])],
            ['Alchemist/Brigands', 'Roll 1d6: 1–3: Wandering Alchemist; 4–6: Brigands.', alchemistOr('Wandering Alchemist', 'Brigands', DD + '#Bandit', undefined, 'Bandits')],
            ['Oracle', 'See into the surrounding 6 hexes.'],
            ['Sisters’ Omen (Strong)', OMEN + omenLinks]
        ],
        Major: [
            ['Wanderer (Smith/Trader)', 'Roll 1d6: 1–3 a Smith, 4–6 a Trader. Up to Rare items; on 1–3 on a step-down d6, a Journeyworker Smith or Carter instead.', wanderer('Master Smith', 'Caravan Master', 'Journeyworker Smith', 'Carter')],
            ['Obelisk', 'All saves are at Extreme (roll d6) Advantage (1-3) disadvantage (4-6) for the next hour. This hex and surrounding six hexes remain on the map during a recursion.', savesRoll('Extreme')],
            ['Loot Cache 3', 'Roll 1d3 on Loot I, 1d2 on Loot II, and once on Loot III tables.', lootRoll([[3, 'Loot I', 'loot-i'], [2, 'Loot II', 'loot-ii'], [0, 'Loot III', 'loot-iii']])],
            ['Alchemist/Wild Hunt', 'Roll 1d6: 1–3: Master Alchemist; 4–6: Wild Hunt.', alchemistOr('Master Alchemist', 'Wild Hunt', creatureHref('Wild Hunt'), 'Wandering Alchemist')],
            ['Portal', 'You can traverse the portal to any hex that is revealed.'],
            ['Sisters’ Warning', OMEN + omenLinks]
        ]
    };

    // Still Watch (d6 + consecutive count); index 0 = result 1, index 7 = 8+
    const STILL = [
        ['True quiet', 'Nothing stirs. Your next Recovery or rest in this Exploration hex restores 1 extra Vitality.'],
        ['Old passage', `Tracks, a cold firepit or a dropped tool. Gain ${link(CORE + '#advantage-and-disadvantage', 'Moderate Advantage')} on your next Explore or tracking check in this Exploration hex.`],
        ['Shifting sky', `The weather turns early. Reroll weather now (see ${link('Terrain.html#Weather', 'Weather')}); the result lasts for the rest of this Watch and the next.`],
        ['Distant sound', 'Bells, voices or something large moving away. Note it; nothing comes of it yet.'],
        ['Watched', 'You feel eyes on you, but find nothing. Your next Danger Die roll adds 1 die.'],
        ['Sign of the pattern', 'A shape in the bark, a thread caught on a thorn. If any Ordeal is not yet Prepared, learn the type of its next missing Fragment.'],
        ['Too still', 'Birds fall silent and the wind drops. Your next Danger Die roll adds 1 die, and a Common result is treated as Uncommon.'],
        ['The silence breaks', 'Something has been waiting. Roll on the Uncommon Encounter table; it has surprise unless you win an opposed Anima check. Reset the count.']
    ];

    // Creatures with the Mindless trait in the Creature Compendium. Guile cannot affect them, so their
    // disposition cannot be changed by Parley, a Ruse or an approach.
    const MINDLESS = new Set(['Animal, Large (Insect Swarm)', 'Animal, Medium (Large Centipede)', 'Animal, Huge (Giant Beetle)',
        'Fungal Folk', 'Skeleton', 'Zombie']);
    const MINDLESS_NOTE = `Mindless: its disposition cannot be changed. Guile cannot affect it, so Parley, a Ruse and the approaches have no effect (${link(CC + '#common-traits', 'Common Traits')}).`;

    // The Fated Road: inside an Ordeal's footprint
    const FR = 'ordeals.html';
    const ORDEAL_ENCOUNTERS = [   // 1d6: 1–2, 3, 4, 5, 6
        ['Adversary', 'A creature or band of the Ordeal’s tier stands in the way. Fight, parley, hide, flee or trick it.'],
        ['Hazard', 'The site itself is dangerous: a collapse, a flood, a fire, a fall. One check at the task’s BAM!; on a failure, take the harm it names, or 1d6 damage if it names none (1d6+1 in a Major Ordeal or the Reckoning).'],
        ['Witness', 'Someone knows something. Parley at the task’s BAM!; on a success they give a Fragment for another event or tell you the Cause’s weakness (Minor Advantage on the decisive check).'],
        ['Temptation', `An easier way, at a price: Corruption, a broken oath, a life traded. Accepting it counts the encounter as resolved, and calls for a ${link('doom-and-boon.html#doom-save', 'Doom save')}, and earns 1 ${link('doom-and-boon.html#earning-boon', 'Boon Point')}.`],
        ['Signature', 'An encounter from the Goal’s own signature table.']
    ];
    const ordealEncounterRow = r => ORDEAL_ENCOUNTERS[r <= 2 ? 0 : r - 2];
    const SETBACKS = [
        ['Delay', 'Lose 1 Watch: the road floods, the witness hides, the door is barred.'],
        ['Losses', 'Lose 1d3 uses of food, water or torches, or 1 Durability from one item.'],
        ['Hunted', 'The Adversary knows you are here. Add one Adversary encounter to your next task.'],
        ['Turned', 'The place’s people turn Wary. Anima tasks are at Minor Disadvantage until a task succeeds.'],
        ['Wounded', 'The character with the lowest Vitality takes a Minor Condition of the Narrator’s choice.'],
        ['The Adversary’s gaze', `Every character in the footprint makes a ${link('doom-and-boon.html#doom-save', 'Doom save')}.`]
    ];
    function setbackHtml() {
        const r = roll(6), [name, text] = SETBACKS[r - 1];
        let extra = '';
        if (r === 2) { const n = roll(3); extra = ` (1d3 = ${n})`; }
        return { name, html: `<p class="sub-roll">Setback d6 = ${r}: <strong>${name}.</strong> ${text}${extra} Lower the Ruin die by 1. A character may spend 1 ${link('doom-and-boon.html#boon-points', 'Boon Point')} to cancel the Setback as it is rolled; the Ruin die still drops (${link(FR + '#setbacks-and-the-ruin-die', 'Setbacks')}).</p>` };
    }

    // Disposition and behaviour (Actions, Encounters, & Mishaps)
    const DEMEANOURS = ['Hostile', 'Wary', 'Curious', 'Friendly', 'Helpful'];
    const dispositionReading = sum => sum <= 3 ? 'Hostile' : sum <= 6 ? 'Wary' : sum <= 9 ? 'Curious' : sum <= 11 ? 'Friendly' : 'Helpful';
    const DEMEANOUR_TEXT = {
        Hostile: 'Hostile creatures will attack if they pass a Morale save, or try to hinder the players if they fail.',
        Wary: 'Wary creatures will deceive or hinder you if they pass a Morale check, or avoid you if they fail.',
        Curious: 'Curious creatures will be Wary or Friendly depending on your approach to them. Choose your approach:',
        Friendly: 'Friendly creatures are kindly disposed and will help if it costs them little: sharing information, answering questions and giving directions. They won’t endanger themselves for you.',
        Helpful: 'Helpful creatures give whatever aid they can, even at some cost to themselves. If suitably enticed, there is a 1 in 6 chance they will travel with you.'
    };
    const BEHAVIOUR = {
        Hostile: ['Attacks immediately', 'Threatens, demands tribute', 'Attempts to ambush', 'Issues ultimatum, gives you one chance to flee', 'Intimidates, then attacks if resisted', 'Calls for reinforcements or sets a trap', 'Tries to capture or restrain you', 'Uses a special ability or environmental hazard', 'Taunts or insults you', 'Attempts to destroy your equipment or supplies'],
        Wary: ['Keeps distance, observes', 'Issues a warning', 'Demands you state your purpose', 'Offers a trade, but is suspicious', 'Attempts to mislead or send you away', 'Retreats if approached, but may return', 'Sets up a defensive position', 'Tests you with a minor challenge or riddle', 'Watches silently, waiting for you to act', 'Sends a messenger or animal to spy on you'],
        Curious: ['Approaches cautiously', 'Asks questions', 'Offers minor trade or information', 'Follows you at a distance', 'Tests your intentions with a harmless trick', 'Invites you to share a meal or story', 'Mimics your actions or speech', 'Offers to exchange stories or secrets', 'Examines your belongings with fascination', 'Asks to join you for a short time'],
        Friendly: ['Greets warmly', 'Offers aid or supplies', 'Shares useful information', 'Invites you to join them', 'Asks for your help with a small task', 'Offers to travel together for a Watch', 'Sings, tells a joke, or entertains', 'Shares a rumour or warning about the area', 'Offers to introduce you to an ally', 'Gives you a token of friendship'],
        Helpful: ['Heals or protects you', 'Gives a rare item or secret', 'Warns of nearby danger', 'Offers to guide you', 'Shares a rumour or prophecy', 'Asks nothing in return, simply helps', 'Offers to teach you a skill or lore', 'Intervenes on your behalf in a future encounter', 'Offers sanctuary or a safe place to rest', 'Sacrifices something valuable for your benefit']
    };
    // Encounter actions and when each is available
    const ACTIONS = [
        ['Combat', `${AE}#combat`, () => true],
        ['Parley', `${AE}#parley`, d => d !== 'Hostile'],
        ['Hide', `${AE}#hide`, () => true, 'requires cover'],
        ['Flee', 'Pursuit-and-Evade.html', () => true],
        ['Ruse', `${AE}#ruse`, d => d !== 'Hostile'],
        ['Submit', `${AE}#encounter-actions`, () => true]
    ];

    // ---- Session state for the Danger Die ----
    const watch = { stillCount: 0, extraDie: false, tooStill: false };

    // ---- Controls ----
    function render() {
        el('d20-count').textContent = state.d20;
        el('d6-count').textContent = state.d6;
        document.querySelectorAll('[data-step]').forEach(b => {
            const [min, max] = LIMITS[b.dataset.step], n = state[b.dataset.step], d = +b.dataset.delta;
            b.disabled = (d < 0 && n <= min) || (d > 0 && n >= max);
        });
        wyrdBox.disabled = state.d6 === 0;
        if (state.d6 === 0) wyrdBox.checked = false;
        rollBtn.disabled = state.d20 + state.d6 === 0;
    }
    document.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.step, [min, max] = LIMITS[k];
        state[k] = Math.min(max, Math.max(min, state[k] + (+b.dataset.delta)));
        render();
    }));

    const PRESETS = {
        check:       { d20: 1, d6: 0, wyrd: false },
        danger:      { d20: 0, d6: 2, wyrd: true,  mod: 0 },
        initiative:  { d20: 0, d6: 1, wyrd: false },
        disposition: { d20: 0, d6: 2, wyrd: false, mod: 0 },
        omen:        { d20: 0, d6: 1, wyrd: false },          // Modifier box = Watches already waited
        setback:     { d20: 0, d6: 1, wyrd: false, mod: 0 },
        doom:        { d20: 1, d6: 0, wyrd: false },          // Modifier box = Anima modifier + Doom Save Bonus
        decisive:    { d20: 1, d6: 0, wyrd: false },          // Modifier box = attribute + skill; BAM! after Advantage
        companion:   { d20: 1, d6: 0, wyrd: false, mod: 2 },  // Modifier box = Companion bonus (+2 / +4 / +6)
        price:       { d20: 0, d6: 1, wyrd: false, mod: 0 },  // a trainer's price
        still:       { d20: 0, d6: 1, wyrd: false, mod: 0 }   // end of a quiet Watch
    };
    const PRICES = [
        'Coin: as much as the trainer thinks the trainee can bear', 'Coin: as much as the trainer thinks the trainee can bear',
        'A service: an extra Proving lesson done for the trainer', 'An item of value',
        'An oath: a promise the trainee must keep', 'A secret, or a Fragment the trainee holds'];
    // Order of Play rolls, added beside the page's own quick-roll buttons
    (function addOrderOfPlayPresets() {
        const box = document.querySelector('.presets');
        if (!box) return;
        [['omen', 'Omen Roll (1d6 + Watches waited)'], ['setback', 'Setback (1d6)'], ['doom', 'Doom Save (d20 + Anima + Doom Save Bonus)'],
         ['decisive', 'Decisive or Mastery Check (d20)'], ['companion', 'Companion Support (d20 + 2/4/6)'], ['price', 'Trainer’s Price (1d6)'], ['still', 'Still Watch (end of a quiet Watch)']].forEach(([k, label]) => {
            if (box.querySelector(`[data-preset="${k}"]`)) return;
            const b = document.createElement('button'); b.type = 'button'; b.dataset.preset = k; b.textContent = label; box.appendChild(b);
        });
    })();
    let activePreset = null;
    document.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
        const p = PRESETS[b.dataset.preset];
        state.d20 = p.d20; state.d6 = p.d6;
        render();
        wyrdBox.checked = p.wyrd;
        if ('mod' in p) modInput.value = p.mod;
        activePreset = b.dataset.preset;
        doRoll();
    }));
    // Any manual change ends the preset's special reading (e.g. disposition)
    [wyrdBox, modInput, bamSelect].forEach(c => c.addEventListener('change', () => { activePreset = null; }));
    document.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => { activePreset = null; }));

    // ---- Reading the dice ----
    function d20Verdict(nat, total, bam) {
        if (nat === 1) return { text: 'Fumble. A natural 1 always fails.', cls: 'fumble' };
        if (nat === 20) return { text: 'Critical Success. A natural 20 always succeeds (unless Might applies).', cls: 'crit' };
        if (bam === null) return null;
        if (total >= bam + 6) return { text: `Succeed with Style (${total} vs ${bam})`, cls: 'crit' };
        if (total >= bam) return { text: `Success (${total} vs ${bam})`, cls: '' };
        return { text: `Failure (${total} vs ${bam})`, cls: 'fumble' };
    }
    const signed = n => (n >= 0 ? '+' : '−') + Math.abs(n);

    // ---- Disposition and behaviour ----
    let blockSeq = 0;
    // Rolls 2d6 disposition (unless one is given) and a d20 behaviour, as HTML.
    function dispositionBlock(opts = {}) {
        const id = 'disp-' + (++blockSeq);
        let dice = null, demeanour = opts.demeanour, how = opts.how || '';
        if (!demeanour) {
            dice = [roll(6), roll(6)];
            demeanour = dispositionReading(dice[0] + dice[1]);
            how = `Disposition 2d6: ${dice[0]} + ${dice[1]} = ${dice[0] + dice[1]}`;
        }
        let shown = demeanour, alchemistNote = '';
        if (opts.alchemist && demeanour === 'Hostile') { shown = 'Wary'; alchemistNote = ' A wandering dealer treats Hostile as Wary.'; }
        return { id, demeanour: shown, html: `<div class="disposition-block" id="${id}" data-alchemist="${opts.alchemist ? 1 : ''}" data-mindless="${opts.mindless ? 1 : ''}">${demeanourHtml(shown, how, alchemistNote, undefined, opts.mindless)}</div>` };
    }
    function demeanourHtml(d, how, extra = '', b = roll(20), mindless = false) {
        const act = BEHAVIOUR[d][Math.ceil(b / 2) - 1];
        let html = `<p class="roll-tag">${how}${extra}</p>
            <p>Disposition: <span class="demeanour ${d.toLowerCase()}">${d}</span> (${link(AE + '#parley', 'Parley')})</p>
            <p>${mindless && d === 'Curious' ? 'Curious: it will investigate you, but your approach cannot change how it acts.' : DEMEANOUR_TEXT[d]}</p>`;
        if (mindless) html += `<p class="pending-note">${MINDLESS_NOTE}</p>`;
        if (d === 'Curious' && !mindless) {
            html += `<div class="card-buttons">
                <button type="button" data-approach="friendly">Friendly approach (Guile check)</button>
                <button type="button" data-approach="neutral">Neutral approach</button>
                <button type="button" data-approach="aggressive">Aggressive approach</button></div>
                <p class="roll-tag">The Friendly approach rolls d20 + the Modifier box above: put your Anima modifier + Guile rank there first.</p>`;
        }
        html += `<p>Behaviour d20 = ${b}: <strong>${act}</strong> (${link(AE + '#encounter-behaviour-table-by-demeanour-d20', 'Encounter Behaviour Table')})</p>`;
        if (d === 'Helpful' && !mindless) { const j = roll(6); html += `<p class="roll-tag">Travel with you, if suitably enticed: 1d6 = ${j}, ${j === 1 ? 'yes, it will join you.' : 'no.'}</p>`; }
        const allowed = (name, ok) => ok(d) && !(mindless && (name === 'Parley' || name === 'Ruse'));
        html += `<ul class="action-list">${ACTIONS.map(([name, href, ok, note]) =>
            `<li class="${allowed(name, ok) ? '' : 'unavailable'}">${link(href, name)}${note && allowed(name, ok) ? ` <small>(${note})</small>` : ''}</li>`).join('')}</ul>`;
        return html;
    }
    // Curious: resolve an approach
    results.addEventListener('click', e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        if (btn.dataset.approach) {
            const block = btn.closest('.disposition-block');
            let d, how;
            if (btn.dataset.approach === 'friendly') {
                const mod = parseInt(modInput.value, 10) || 0, nat = roll(20), total = nat + mod;
                if (total >= 13) { const r = roll(6); d = r <= 4 ? 'Friendly' : 'Helpful';
                    how = `Friendly approach: Guile ${nat} ${signed(mod)} = ${total} vs Average (13), success; 1d6 = ${r}`; }
                else { d = 'Wary'; how = `Friendly approach: Guile ${nat} ${signed(mod)} = ${total} vs Average (13), failure`; }
            } else if (btn.dataset.approach === 'neutral') {
                const r = roll(6); d = r <= 3 ? 'Wary' : 'Friendly'; how = `Neutral approach: 1d6 = ${r}`;
            } else {
                const r = roll(6); d = r <= 4 ? 'Wary' : 'Hostile'; how = `Aggressive approach: 1d6 = ${r}`;
            }
            let extra = '';
            if (block.dataset.alchemist && d === 'Hostile') { d = 'Wary'; extra = ' The Alchemist treats Hostile as Wary.'; }
            block.innerHTML = demeanourHtml(d, how, extra);
            addHistory(`Approach: ${d}`);
        } else if (btn.dataset.action === 'disposition') {
            const card = btn.closest('.event-card');
            const blk = dispositionBlock({ alchemist: !!btn.dataset.alchemist });
            btn.remove();
            card.insertAdjacentHTML('beforeend', blk.html);
            addHistory(`Disposition: ${blk.demeanour}`);
        } else if (btn.dataset.action === 'reset-still') {
            watch.stillCount = 0; btn.closest('p').textContent = 'Still Watch count reset to 0.';
        }
    });

    // An encounter card for a creature, with surprise and disposition
    function encounterCard(title, titleHref, tag, note, opts = {}) {
        const disp = dispositionBlock({ alchemist: opts.alchemist, mindless: opts.mindless || MINDLESS.has(title) });
        const surprise = opts.surprise ||
            `Check for surprise: an opposed Anima check (${link(AE + '#surprise', 'Surprise')}); then ${link(AE + '#initiative', 'Initiative')} if order matters (1d6 + Anima modifier).`;
        return { demeanour: disp.demeanour, html: `<div class="event-card">
            <h4>${titleHref ? link(titleHref, title) : title}</h4>
            <p class="roll-tag">${tag}</p>${note ? `<p>${note}</p>` : ''}
            <p>${surprise}</p>${disp.html}
            <p class="source">${opts.source ? opts.source + ' · ' : ''}Procedure: ${link(AE + '#encounter-procedure-reference', 'Encounter Procedure Reference')}</p></div>` };
    }

    // The Still Watch table, rolled at the end of a Watch in which no Danger Die roll gave an
    // encounter or a Special Event: 1d6 + the number of Still Watches in a row before this one.
    function stillWatchResult(r) {
        const out = [];
            const count = watch.stillCount, total = r + count, row = STILL[Math.min(total, 8) - 1];
            const tag = `Still Watch, d6 = ${r}${count ? ` + ${count} (consecutive Still Watches) = ${total}` : ''}`;
            let log = `Still Watch: ${row[0]}`;
            if (total >= 8) {
                watch.stillCount = 0;
                const d = roll(20), name = UNCOMMON[d - 1];
                const card = encounterCard(name, creatureHref(name), `${tag} → Uncommon Encounter, d20 = ${d}`,
                    `<strong>The silence breaks.</strong> ${row[1]}`,
                    { surprise: `It has surprise unless you win an opposed Anima check (${link(AE + '#surprise', 'Surprise')}).`,
                      source: `Source: ${link(DD + '#still-watch', 'Still Watch table')} · ${link(DD + '#encounter-tables', 'Encounter Tables')}` });
                out.push(card.html);
                return { html: out.join(''), verdict: 'No encounter… until the silence breaks.', cls: 'fumble', log: `Still Watch 8+: ${name} (${card.demeanour})` };
            }
            watch.stillCount++;
            if (total === 5) watch.extraDie = true;
            if (total === 7) { watch.extraDie = true; watch.tooStill = true; }
            out.push(`<div class="event-card quiet"><h4>${row[0]}</h4><p class="roll-tag">${tag}</p><p>${row[1]}</p>
                <p class="roll-tag">Consecutive Still Watches: ${watch.stillCount}. <button type="button" data-action="reset-still">Reset count</button></p>
                ${watch.extraDie ? '<p class="pending-note">Your next Danger Die roll will add 1 die automatically.</p>' : ''}
                <p class="source">Source: ${link(DD + '#still-watch', 'Still Watch table')}</p></div>`);
            return { html: out.join(''), verdict: 'A Still Watch.', cls: '', log };
    }

    // Reads a Danger Die roll in full. Returns { html, verdict, log, cls }.
    function readDanger(values, sum, addedNote) {
        const n = values.length, out = [];
        const tierOf = n === 1 ? 'Minor' : n === 2 ? 'Moderate' : 'Major';
        if (addedNote) out.push(`<p class="pending-note">${addedNote}</p>`);
        const tooStill = watch.tooStill; watch.tooStill = false;

        const inFootprint = footprintBox && footprintBox.checked;
        // Wyrd die 1 inside an Ordeal's footprint: the Fated Road table replaces the Special Event
        if (values[0] === 1 && inFootprint) {
            watch.stillCount = 0;
            const r = roll(6);
            let title, body, log;
            if (r <= 2) { const sb = setbackHtml(); title = `Setback: ${sb.name}`; body = sb.html; log = `Footprint Wyrd 1: Setback (${sb.name})`; }
            else if (r <= 4) { title = 'A Witness, or a Fragment'; body = `<p>You meet a Witness, or find a Fragment for another event (${link(FR + '#fragments-preparation-and-omens', 'Fragments, Preparation, and Omens')}).</p>`; log = 'Footprint Wyrd 1: Witness or Fragment'; }
            else { title = 'The Trouble flares'; body = `<p>If the Ordeal is Prepared, roll for its Omen now: use the <strong>Omen Roll</strong> button above with the Watches waited in the Modifier box (${link('ordeals.html#fragments-preparation-and-omens', 'Omen Timing')}).</p>`; log = 'Footprint Wyrd 1: the Trouble flares'; }
            out.push(`<div class="event-card special"><h4>${title}</h4>
                <p class="roll-tag">Wyrd die 1 inside an Ordeal’s footprint, d6 = ${r}</p>${body}
                <p class="source">Source: ${link(FR + '#travel-terrain-and-the-danger-die', 'The Danger Die inside the footprint')}</p></div>`);
            return { html: out.join(''), verdict: 'The Wyrd die shows 1 inside the footprint.', cls: 'crit', log };
        }

        // Special Event
        if (values[0] === 1) {
            watch.stillCount = 0;
            const r = roll(6), [name, desc, sub] = SPECIAL[tierOf][r - 1];
            let body = `<p>${desc}</p>`, log = `${tierOf} Special Event: ${name}`;
            if (sub) {
                const s = sub();
                body += `<p class="sub-roll">${s.html}</p>`;
                if (s.encounter) {
                    body += `<div class="card-buttons"><button type="button" data-action="disposition"${s.encounter.alchemist ? ' data-alchemist="1"' : ''}>Roll disposition and behaviour</button></div>`;
                    log += ` (${s.encounter.name})`;
                }
            }
            out.push(`<div class="event-card special"><h4>${name}</h4>
                <p class="roll-tag">${tierOf} Special Event, d6 = ${r}</p>${body}
                <p class="source">Source: ${link(DD + '#Special-Events', 'Special Events')} · ${link(DD + '#Danger-Die', 'The Wyrd die')}</p></div>`);
            return { html: out.join(''), verdict: `The Wyrd die shows 1: ${tierOf} Special Event.`, cls: 'crit', log };
        }

        // No encounter. The Still Watch table is rolled once, at the end of a quiet Watch (see the Still Watch preset)
        const BANDS = { 1: [5, 6, 99], 2: [5, 9, 12], 3: [7, 11, 14], 4: [9, 13, 17] }[Math.min(Math.max(n, 1), 4)];
        if (sum <= BANDS[0]) {
            out.push(`<div class="event-card quiet"><h4>No encounter</h4><p>Keep going: the next roll comes with the next Watch.</p>
                <p>If no Danger Die roll this Watch gives an encounter or a Special Event, it is a ${link(DD + '#still-watch', 'Still Watch')}: at the end of the Watch, press <strong>Still Watch (end of a quiet Watch)</strong>.</p>
                <p class="source">Source: ${link(DD + '#when-danger-finds-you', 'When the Danger Die finds something')}</p></div>`);
            return { html: out.join(''), verdict: 'No encounter. Keep going.', cls: '', log: 'No encounter' };
        }

        // Encounters
        watch.stillCount = 0;
        const rarity = sum > BANDS[2] ? 'Rare' : (sum > BANDS[1] || tooStill) ? 'Uncommon' : 'Common';
        if (inFootprint) {
            const f = roll(6);
            if (f >= 4) {
                const r = roll(6), [kind, text] = ordealEncounterRow(r);
                let html = `<div class="event-card"><h4>Ordeal Encounter: ${kind}</h4>
                    <p class="roll-tag">${rarity} result inside the footprint; d6 = ${f}, so it belongs to the Ordeal. Ordeal encounter d6 = ${r}</p><p>${text}</p>`;
                if (kind === 'Adversary' || kind === 'Witness') {
                    const disp = dispositionBlock({});
                    html += `<p>Check for surprise: an opposed Anima check (${link(AE + '#surprise', 'Surprise')}).</p>${disp.html}`;
                }
                html += `<p class="source">Source: ${link(FR + '#ordeal-structure', 'Ordeal Structure')} · ${link(FR + '#travel-terrain-and-the-danger-die', 'The Danger Die inside the footprint')}</p></div>`;
                out.push(html);
                return { html: out.join(''), verdict: `${rarity} Encounter: the Ordeal’s own.`, cls: kind === 'Adversary' ? 'fumble' : '', log: `Ordeal encounter: ${kind}` };
            }
            out.push(`<p class="pending-note">Inside the footprint, d6 = ${f}: the region’s normal ${rarity} table is used.</p>`);
        }
        if (sum > BANDS[2]) {
            const d = roll(20), [, , name, inBook, note, sub] = RARE.find(([a, b]) => d >= a && d <= b);
            const href = inBook ? creatureHref(name) : DD + '#rare-encounter-table';
            out.push(`<div class="event-card"><h4>${link(href, name)}</h4>
                <p class="roll-tag">Rare Encounter, d20 = ${d}</p><p>${note}</p>
                ${sub ? `<p class="sub-roll">${sub()}</p>` : ''}
                <p>Rare encounters are events, not simply fights; approaching with steel drawn is almost always the wrong choice.</p>
                <div class="card-buttons"><button type="button" data-action="disposition">Roll disposition and behaviour</button></div>
                <p class="source">Source: ${link(DD + '#rare-encounter-table', 'Rare Encounters')}${inBook ? ` · ${link(href, 'Creature Compendium')}` : ''}</p></div>`);
            return { html: out.join(''), verdict: 'Rare Encounter.', cls: 'fumble', log: `Rare: ${name}` };
        }
        let column, label, d6col = null;
        if (sum > BANDS[1] || tooStill) {
            column = UNCOMMON; label = tooStill && sum <= BANDS[1] ? 'Uncommon Encounter (Too still: a Common result counts as Uncommon)' : 'Uncommon Encounter';
        } else {
            d6col = roll(6); column = d6col <= 3 ? COMMON_I : COMMON_II;
            label = `Common Encounter ${d6col <= 3 ? 'I' : 'II'} (column d6 = ${d6col})`;
        }
        const d = roll(20), name = column[d - 1];
        const card = encounterCard(name, creatureHref(name), `${label}, d20 = ${d}`, '',
            { source: `Source: ${link(DD + '#encounter-tables', 'Encounter Tables')}` });
        out.push(card.html);
        const kind = column === UNCOMMON ? 'Uncommon' : 'Common';
        return { html: out.join(''), verdict: `${kind} Encounter.`, cls: '', log: `${kind}: ${name} (${card.demeanour})` };
    }

    // ---- Rolling ----
    let busy = false;
    function doRoll() {
        if (busy || state.d20 + state.d6 === 0) return;
        busy = true; rollBtn.disabled = true;
        const mod = parseInt(modInput.value, 10) || 0;
        const bam = bamSelect.value === '' ? null : +bamSelect.value;
        const wyrd = wyrdBox.checked && state.d6 > 0;
        // "Watched" / "Too still": the next Danger Die roll adds 1 die (the pool never exceeds 4d6)
        let addedNote = '';
        if (wyrd && watch.extraDie) {
            watch.extraDie = false;
            if (state.d6 < 4) { state.d6++; addedNote = `+1 die from the last Still Watch: rolling ${state.d6}d6.`; }
            else addedNote = 'The last Still Watch added 1 die, but the pool is already at its 4d6 maximum.';
        }
        // Inside an Ordeal's footprint: +1 die for the Trouble, +1 more at a Major Ordeal's Cause (pool max 4d6)
        let pool = state.d6;
        if (wyrd && footprintBox && footprintBox.checked) {
            const want = 1 + (causeBox && causeBox.checked ? 1 : 0), added = Math.max(0, Math.min(4, pool + want) - pool);
            pool += added;
            addedNote += (addedNote ? ' ' : '') + (added ? `+${added} die for the Ordeal’s Trouble: rolling ${pool}d6.` : 'The Trouble adds a die, but the pool is already at its 4d6 maximum.');
        }
        const d20s = Array.from({ length: state.d20 }, () => roll(20));
        const d6s = Array.from({ length: pool }, () => roll(6));

        // Build the tray
        tray.innerHTML = '';
        const nodes = [];
        d20s.forEach(() => { const d = document.createElement('div'); d.className = 'die d20 rolling'; tray.appendChild(d); nodes.push({ d, sides: 20 }); });
        d6s.forEach((_, i) => { const d = document.createElement('div'); d.className = 'die d6 rolling'; tray.appendChild(d); nodes.push({ d, sides: 6, wyrd: wyrd && i === 0 }); });
        const finals = [...d20s, ...d6s];
        const paint = (n, v) => { n.d.innerHTML = n.sides === 20 ? d20Svg(v) : d6Svg(v, n.wyrd); };

        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const settle = () => {
            nodes.forEach((n, i) => {
                paint(n, finals[i]);
                n.d.classList.remove('rolling');
                if (finals[i] === 1) n.d.classList.add('nat-one');
                if (finals[i] === n.sides) n.d.classList.add('nat-max');
            });
            showResults(d20s, d6s, mod, bam, wyrd, addedNote);
            busy = false; render();
        };
        if (reduce) { settle(); return; }
        let ticks = 0;
        const timer = setInterval(() => {
            nodes.forEach(n => paint(n, roll(n.sides)));
            if (++ticks >= 8) { clearInterval(timer); settle(); }
        }, 75);
    }

    function addHistory(text) {
        const li = document.createElement('li');
        li.textContent = text;
        history.prepend(li);
        while (history.children.length > 10) history.lastElementChild.remove();
    }

    function showResults(d20s, d6s, mod, bam, wyrd, addedNote) {
        const out = [], log = [];
        d20s.forEach((nat, i) => {
            const total = nat + mod, v = d20Verdict(nat, total, bam);
            const label = d20s.length > 1 ? `d20 #${i + 1}` : 'd20';
            out.push(`<p class="result-line"><strong>${label}:</strong> rolled ${nat}${mod ? ` ${signed(mod)} = <strong>${total}</strong>` : ''}` +
                     (bam !== null ? ` against ${BAM_NAMES[bam]} (${bam})` : '') + '</p>');
            if (v) out.push(`<p class="verdict ${v.cls}">${v.text}</p>`);
            log.push(`d20: ${nat}${mod ? ` ${signed(mod)} = ${total}` : ''}${v ? ' (' + v.text.split('.')[0].replace(/ \(.*/, '') + ')' : ''}`);
        });
        let card = '';
        if (activePreset === 'doom' && d20s.length === 1 && !d6s.length) {
            const nat = d20s[0], total = nat + mod, failed = nat === 1 || (bam !== null && nat !== 20 && total < bam);
            card = `<div class="event-card${failed ? '' : ' quiet'}"><h4>Doom Save${bam !== null ? ` against ${BAM_NAMES[bam]} (${bam})` : ''}</h4>
                <p>${failed ? 'On a failure, lose 1 Doom and suffer the Goal’s extra effect.' : bam === null ? 'Choose the Doom BAM! above: Average (13) between Ordeals (including a Fragment hunt before the Omen) or in a Minor one, Difficult (16) in a Moderate, Challenging (19) in a Major, Formidable (22) at the Reckoning.' : 'Your Doom holds.'}
                Put your Anima modifier plus your Doom Save Bonus in the Modifier box (Intact +2, Tested +1, Pressed 0, Failing −1). A Failing character (Doom 1–2) also rolls at Minor Disadvantage: lower the Modifier by 1 more.</p>
                <p class="source">Source: ${link('doom-and-boon.html#doom-save', 'The Doom save')} · ${link('doom-and-boon.html#doom-bam', 'The Doom BAM!')} · ${link('doom-and-boon.html#doom-goal-effects', 'Extra effects by Goal')}</p></div>`;
        }
        if (activePreset === 'decisive' && d20s.length === 1 && !d6s.length) {
            const nat = d20s[0], total = nat + mod;
            const near = bam !== null && nat !== 1 && nat !== 20 && total < bam && total >= bam - 2;
            const ok = bam !== null && nat !== 1 && (nat === 20 || total >= bam);
            const head = bam === null ? 'Choose the BAM! first' : ok ? 'The Ordeal succeeds' : near ? 'Near miss: success at a cost' : 'The decisive check fails';
            if (near) out.push(`<p class="verdict">Near miss (failed by ${bam - total}).</p>`);
            card = `<div class="event-card${ok ? ' quiet' : near ? ' special' : ''}"><h4>${head}</h4>
                <p>${bam === null ? 'Set the BAM! to the Decisive BAM! after Advantage: each completed task (or lesson) moves it one step easier, to a maximum of three.'
                    : ok ? 'The Trouble is resolved. Each character who took a role counts the Ordeal towards their Degrees, and Doom is restored by tier.'
                    : near ? 'The Ordeal succeeds, but the Adversary gains a Hold and no Doom is restored. Off the Fated Road, the place’s Danger Die rises by 1 for good. In a Training Ordeal, the trainer demands a second price. The Reckoning has no near miss.'
                    : 'Roll a Blight; the Adversary gains a Hold; every character who took a role loses 1 Doom. A Training Ordeal’s price is lost.'}</p>
                <p>Spend a ${link('doom-and-boon.html#spending-boon', 'Boon Point')} to reroll before you accept the result.</p>
                <p class="source">Source: ${link(FR + '#decisive-check', 'The decisive check')} · ${link(FR + '#near-miss', 'Near miss')} · ${link('Advancement.html#training-ordeals', 'Training Ordeals')}</p></div>`;
        }
        if (activePreset === 'companion' && d20s.length === 1 && !d6s.length) {
            const nat = d20s[0], total = nat + mod, ok = bam !== null && nat !== 1 && (nat === 20 || total >= bam);
            card = `<div class="event-card${ok ? ' quiet' : ''}"><h4>Companion Support: ${nat === 1 ? 'Skill Mishap' : bam === null ? 'choose the task BAM!' : ok ? 'it Supports' : 'it fails'}</h4>
                <p>${nat === 1 ? `A natural 1: a ${link('mishaps-misfires.html#skill-mishap', 'Skill Mishap')} for the Companion, and no Support.` : ok ? 'The Lead gains Minor Advantage (+1). A Companion never gives more than Minor Advantage; Moderate needs two successful Supports from characters.' : 'No Support.'}</p>
                <p>Set the Modifier to the Companion’s bonus: +2 (Competent), +4 (Accomplished) or +6 (Adept), and the BAM! to the task’s. While its character’s Doom is Failing, lower it by 1.</p>
                <p class="source">Source: ${link(FR + '#companions-as-seconds', 'Companions as Seconds')}</p></div>`;
        }
        if (d6s.length) {
            const sum = d6s.reduce((a, b) => a + b, 0), high = Math.max(...d6s);
            const shownSum = d20s.length ? sum : sum + mod;
            const dice = d6s.map((v, i) => (wyrd && i === 0 ? `<strong title="Wyrd die">${v}ᵂ</strong>` : v)).join(', ');
            out.push(`<p class="result-line"><strong>${d6s.length}d6:</strong> ${dice} · Total <strong>${shownSum}</strong>` +
                     (!d20s.length && mod ? ` (${sum} ${signed(mod)})` : '') +
                     (d6s.length > 1 ? ` · Highest <strong>${high}</strong>` : '') + '</p>');
            let note = '', cls = '', extraLog = '';
            if (wyrd) {
                const r = readDanger(d6s, sum, addedNote);
                note = r.verdict; cls = r.cls; card = r.html; extraLog = r.log;
            } else if (activePreset === 'omen' && d6s.length === 1 && !d20s.length) {
                const total = sum + mod, arrives = total >= 6;
                note = arrives ? 'The Omen arrives.' : 'No Omen yet.'; cls = arrives ? 'crit' : '';
                card = `<div class="event-card${arrives ? ' special' : ' quiet'}"><h4>${arrives ? 'The Omen arrives' : 'No Omen yet'}</h4>
                    <p class="roll-tag">Omen roll: d6 ${sum}${mod ? ` + ${mod} Watches waited` : ''} = ${total}</p>
                    <p>${arrives ? `The Prepared event begins. For an Ordeal, set its Ruin die to 6 (the Reckoning: a d12 at 6 plus 1 per Thread); when a Major Ordeal’s Omen arrives, every character in the footprint makes a ${link('doom-and-boon.html#doom-save', 'Doom save')}.`
                        : 'Add 1 to the Modifier box for the next End of Watch roll. An Ordeal’s Omen is rolled only for Watches spent inside its footprint.'}</p>
                    <p class="source">Source: ${link('ordeals.html#fragments-preparation-and-omens', 'Omen Timing')} · ${link('order-of-play.html#end-of-watch-checklist', 'End of Watch Checklist')}</p></div>`;
            } else if (activePreset === 'still' && d6s.length === 1 && !d20s.length) {
                const r = stillWatchResult(d6s[0]);
                note = r.verdict; cls = r.cls; card = r.html; extraLog = r.log;
            } else if (activePreset === 'setback' && d6s.length === 1 && !d20s.length) {
                const [name, text] = SETBACKS[d6s[0] - 1];
                note = `Setback: ${name}.`; cls = 'fumble';
                let extra = ''; if (d6s[0] === 2) { const n = roll(3); extra = ` (1d3 = ${n})`; }
                card = `<div class="event-card"><h4>Setback: ${name}</h4><p>${text}${extra}</p>
                    <p>Lower the Ruin die by 1. A character may spend 1 ${link('doom-and-boon.html#boon-points', 'Boon Point')} to cancel the Setback; the Ruin die still drops.</p>
                    <p class="source">Source: ${link(FR + '#setbacks-and-the-ruin-die', 'Setbacks and the Ruin Die')}</p></div>`;
            } else if (activePreset === 'price' && d6s.length === 1 && !d20s.length) {
                const t = PRICES[d6s[0] - 1];
                note = `The trainer asks: ${t.split(':')[0]}.`;
                card = `<div class="event-card"><h4>The trainer’s price</h4><p class="roll-tag">1d6 = ${d6s[0]}</p><p>${t}.</p>
                    <p>On a near miss at the Mastery check, roll again and pay both.</p>
                    <p class="source">Source: ${link('Advancement.html#training-the-price', 'The price')}</p></div>`;
            } else if (activePreset === 'disposition' && d6s.length === 2 && !d20s.length) {
                const d = dispositionReading(sum);
                note = `Disposition: ${d}.`; extraLog = '';
                const blk = dispositionBlock({ demeanour: d, how: `Disposition 2d6: ${d6s[0]} + ${d6s[1]} = ${sum}`, mindless: mindlessBox && mindlessBox.checked });
                card = `<div class="event-card"><h4>Disposition: ${d}</h4>${blk.html}
                    <p class="source">Source: ${link(AE + '#parley', 'Parley')} · ${link(AE + '#encounter-behaviour-table-by-demeanour-d20', 'Encounter Behaviour Table by Demeanour')}</p></div>`;
            }
            if (note) out.push(`<p class="verdict${cls ? ' ' + cls : ''}">${note}</p>`);
            log.push(`${d6s.length}d6: ${d6s.join(', ')} = ${shownSum}${note ? ' (' + note.replace(/\.$/, '') + ')' : ''}${extraLog ? ' · ' + extraLog : ''}`);
        }
        results.innerHTML = out.join('') + card;
        addHistory(log.join(' · '));
    }

    // ---- Known disposition: pick one, then roll its behaviour (d20) ----
    // The picker is added here so dice-roller.html needs no change.
    const picker = document.createElement('div');
    picker.className = 'behaviour-picker';
    picker.innerHTML = `<label for="demeanour">Known disposition</label>
        <select id="demeanour">${DEMEANOURS.map(d => `<option value="${d}">${d}</option>`).join('')}</select>
        <button type="button" id="roll-behaviour">Roll Behaviour (d20)</button>
        <label class="check-row"><input type="checkbox" id="mindless"> Mindless creature (disposition cannot change)</label>`;
    const presetsEl = document.querySelector('.presets');
    if (presetsEl) presetsEl.after(picker); else rollBtn.before(picker);
    const demeanourSelect = el('demeanour'), behaviourBtn = el('roll-behaviour'), mindlessBox = el('mindless');

    // Inside an Ordeal's footprint (the Fated Road): added under the Wyrd die option
    const fp = document.createElement('div');
    fp.className = 'footprint-options';
    fp.innerHTML = `<label class="check-row"><input type="checkbox" id="footprint"> Inside an Ordeal’s footprint</label>
        <label class="check-row"><input type="checkbox" id="cause-hex" disabled> At a Major Ordeal’s Cause</label>`;
    const wyrdRow = wyrdBox.closest('.check-row') || wyrdBox.parentElement;
    wyrdRow.after(fp);
    const footprintBox = el('footprint'), causeBox = el('cause-hex');
    footprintBox.addEventListener('change', () => { causeBox.disabled = !footprintBox.checked; if (!footprintBox.checked) causeBox.checked = false; });

    behaviourBtn.addEventListener('click', () => {
        if (busy) return;
        busy = true; behaviourBtn.disabled = true; rollBtn.disabled = true;
        const d = demeanourSelect.value, b = roll(20);
        tray.innerHTML = '';
        const die = document.createElement('div');
        die.className = 'die d20 rolling';
        tray.appendChild(die);
        const finish = () => {
            die.innerHTML = d20Svg(b);
            die.classList.remove('rolling');
            if (b === 1) die.classList.add('nat-one');
            if (b === 20) die.classList.add('nat-max');
            const id = 'disp-' + (++blockSeq);
            results.innerHTML = `<p class="verdict">${d}: ${BEHAVIOUR[d][Math.ceil(b / 2) - 1]}.</p>
                <div class="event-card"><h4>Behaviour: ${d}</h4>
                <div class="disposition-block" id="${id}" data-alchemist="" data-mindless="${mindlessBox.checked ? 1 : ''}">${demeanourHtml(d, `Chosen disposition: ${d}`, '', b, mindlessBox.checked)}</div>
                <p class="source">Source: ${link(AE + '#encounter-behaviour-table-by-demeanour-d20', 'Encounter Behaviour Table by Demeanour')} · ${link(AE + '#parley', 'Parley')}</p></div>`;
            addHistory(`Behaviour (${d}) d20: ${b} (${BEHAVIOUR[d][Math.ceil(b / 2) - 1]})`);
            busy = false; behaviourBtn.disabled = false; render();
        };
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
        let ticks = 0;
        const timer = setInterval(() => {
            die.innerHTML = d20Svg(roll(20));
            if (++ticks >= 8) { clearInterval(timer); finish(); }
        }, 75);
    });

    rollBtn.addEventListener('click', () => { doRoll(); });
    render();
})();
