export const NARRATOR_DIALOGUES = {
  landing: ["I'll take it from here. He'll thank me later"],

  modifier_deck: [
    "He says he isn't counting. He is",
    "Yes, modding a Casio counts",
    "Most of them are still face down. So is he",
    "There's no card for small talk yet",
    "Forty-two was the answer. He's working on the question",
    "He's building a hand he believes in",
    "He keeps forging interesting cards",
    "That card will matter later",
    "He carries them well, doesn't he",
    "He's stacking identity, not just achievement",
  ],

  project: [
    "He'll say it was nothing. It wasn't",
    "He's still thinking about one pixel in there",
    "He'd tell you more, but he's shy",
    "If you liked it, don't tell him. He'll blush",
    "He went quiet while you were reading",
    "He builds like he's solving something personal",
    "Every project leaves a fingerprint",
    "Work is how he thinks out loud",
    "You can tell he wrestled with this",
    "He's designing the way he thinks",
    "He's not satisfied with this. That's a good sign",
  ],

  console: [
    "You opened the console. The narrator noticed",
    "Curiosity — unlocked by opening the console. Grants the ability to see how things are made",
    "Forty-two cards in the deck, and you went looking for the forty-third",
    "Most visitors admire the surface. You're counting the bricks",
    "You found the workshop before the reveal. Mind the unfinished parts",
    "Careful. Looking under the hood is how overthinking starts",
    "I muted him on the front page. You found the notes behind it",
  ],
};

export function getNarratorMessage(stage) {
  const pool = NARRATOR_DIALOGUES[stage] ?? NARRATOR_DIALOGUES.landing;
  return pool[Math.floor(Math.random() * pool.length)];
}
