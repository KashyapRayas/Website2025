export const NARRATOR_DIALOGUES = {
  landing: ["I'll take it from here. He'll thank me later"],

  modifier_deck: [
    "The deck grows heavier. So does he",
    "The collection expands. So does his resolve",
    "He carries more now and carries it well",
    "He's building a hand he believes in",
    "The deck grows. So does his discipline",
    "He's assembling something steady, isn't he",
    "He keeps forging interesting cards",
    "The more he unlocks, the more deliberate he becomes",
    "He unlocked it. Now he has to live up to it",
    "It suits him, though he doesn't realize why yet",
    "He reached for a heavier card this time",
    "He's not afraid of harder cards now",
    "The collection is gaining structure",
    "That card will matter later",
    "He's stacking identity, not just achievement",
    "The deck is beginning to resemble resolve",
    "He's assembling something coherent",
    "He's shaping who he'll be remembered as",
  ],

  project: [
    "He builds like he's solving something personal",
    "Every project leaves a fingerprint",
    "Work is how he thinks out loud",
    "Interesting… he handled that differently",
    "That's growth",
    "He's asking better questions",
    "You can feel the evolution, can't you",
    "You can tell he wrestled with this",
    "He's designing the way he thinks",
    "The ambition outpaces the polish",
    "He sees it. He just hasn't mastered it yet",
    "He's aware of what's missing",
    "He's outgrowing his old limits",
    "He's building taste faster than technique",
    "He's not satisfied with this. That's a good sign",
    "The growth is uneven. That's normal",
    "There's rawness here. That's not weakness",
    "He's closer to mastery than he was yesterday",
  ],

  console: [
    "You opened the console. The narrator noticed",
    "Curiosity — unlocked by opening the console. Grants the ability to see how things are made",
    "Forty-two cards in the deck, and you went looking for the forty-third",
    "Most visitors admire the surface. You're counting the bricks",
    "You found the workshop before the reveal. Mind the unfinished parts",
    "Careful. Looking under the hood is how overthinking starts",
    "The loud version is for the front page. You found the notes behind it",
  ],
};

export function getNarratorMessage(stage) {
  const pool = NARRATOR_DIALOGUES[stage] ?? NARRATOR_DIALOGUES.landing;
  return pool[Math.floor(Math.random() * pool.length)];
}
