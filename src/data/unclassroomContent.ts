export type UnclassroomWorkType = 'poetry' | 'blog' | 'visual-blog';

export interface UnclassroomPost {
  slug: string;
  title: string;
  author: string;
  authorAvatar: string;
  initials: string;
  date: string;
  formattedDate: string;
  tags: string[];
  type: UnclassroomWorkType;
  issueBanner: string;
  summary: string;
  featured?: boolean;
  heroImage?: {
    src: string;
    alt: string;
    creditAuthor: string;
    creditUrl: string;
    creditPlatform: string;
    creditPlatformUrl: string;
  };
  stanzas?: string[][];
  paragraphs?: string[];
  visualBlog?: {
    openingQuote: string;
    introParagraphs: string[];
    imageOne: { src: string; alt: string };
    rowTwo: {
      left: string;
      centerImage: { src: string; alt: string };
      right: string;
    };
    rowThree: {
      leftImage: { src: string; alt: string };
      leftText: string;
      rightText: string;
      rightSmallImage: { src: string; alt: string };
      rightWideImage: { src: string; alt: string };
    };
    rowFour: {
      image: { src: string; alt: string };
      text: string;
    };
    rowFive: {
      leftText: string;
      centerImage: { src: string; alt: string };
      rightText: string;
    };
    rowSix: {
      leftImage: { src: string; alt: string };
      leftText: string;
      leftQuote: string;
      rightImage: { src: string; alt: string };
      rightText: string;
    };
  };
}

export const UNCLASSROOM_LINKS = {
  submitForm: 'https://forms.gle/D5oAGhpdfGicvfaC9',
  issueOneFlipbook: 'https://heyzine.com/flip-book/3772510b82.html',
  instagram: 'https://www.instagram.com/unclassroom',
  discord: 'https://discord.com/invite/94Fh6757WE',
  email: 'mailto:hello.unclassroom@gmail.com',
  emailDisplay: 'hello.unclassroom@gmail.com',
} as const;

export const UNCLASSROOM_QUOTES = [
  '"Never stop learning because life never stops teaching."',
  '"He who laughs most, learns best."',
  '"The beautiful thing about learning is nobody can take it away from you."',
  '"The great aim of education is not knowledge but action."',
  '"The illiterate of the 21st century will not be those who cannot read and write, but those who cannot learn, unlearn, and relearn."',
];

export const UNCLASSROOM_POSTS: UnclassroomPost[] = [
  {
    slug: 'things-you-and-i-cant-google',
    title: "Things You & I Can't Google",
    author: 'Keshavi',
    authorAvatar: 'https://res.cloudinary.com/dmp57h6qg/image/upload/v1767808210/default_oocd8s.png',
    initials: 'K',
    date: '2025-06-24',
    formattedDate: 'Jun 24, 2025',
    tags: ['Blog', "Things I Can't Google", 'Identity'],
    type: 'blog',
    featured: true,
    issueBanner: 'THIS SUBMISSION WAS PART OF ISSUE 1, "THINGS I CAN\'T GOOGLE"',
    summary:
      'On trusting your own “inner Google” when no search engine or map can tell you how to settle in, evolve, and stay true to yourself.',
    heroImage: {
      src: './images-icons/things-you-and-i-cant-google.jpg',
      alt: 'person walking in front of bus with hand on bus',
      creditAuthor: 'Trương Hoàng Huy Ngân',
      creditUrl: 'https://pixabay.com/users/huyngan-12007965/?utm_source=link-attribution&utm_medium=referral&utm_campaign=image&utm_content=4866168',
      creditPlatform: 'Pixabay',
      creditPlatformUrl: 'https://pixabay.com/',
    },
    paragraphs: [
      'Often, we find ourselves stuck in situations where no map—digital or otherwise—can guide us to our destination. Sometimes, we have questions that even a Google search cannot answer. In those moments, you might wonder: who do you turn to for help? That is exactly what we will explore in this blog: things you can’t Google. There will be many times in life when Google simply won’t have the answers you need. In those cases, we must turn inward and rely on our own “inner Google”—that personal vault of experiences, lessons, tips, and tricks we’ve gathered over time. Most importantly, these insights aren’t always available online or accessible to AI. They’re learned through making mistakes, embarking on adventures, breaking a few rules, and simply acting without fear or doubt.',
      'I can say this from experience because I have often found myself in similar situations and, over time, learned to embrace my “inner Google.” Trust me, your “inner Google” doesn’t come with a manual or instructions like your DNA does for the cells in your body. It is something uniquely yours.',
      'For example, when I moved from the place where I had lived since I was two to a new city two years ago, it was hard settling into a new school for the first time. I had never been the “new kid” before, as I had been in one school since kindergarten. It was hard to be in a new house after living in one basically my entire childhood. And there was no inspirational social media influencer or Google that gave me guidelines for settling in. It was experience and my own philosophy that got me through—one that isn’t actually applicable to everyone. But I learned a few things that I like to call the “holy trinity” of my philosophy. These aren’t big, empowering quotes, but a few simple ideas you might want to consider.',
      'First: There are always people better than you, and sometimes, a previous version of yourself may seem better than who you are now. It’s not that you’ve changed for the worse, but that you’ve evolved. Think of our ancestors, the Neanderthals: they led simple lives and may have been braver or more resourceful than us in some ways, but we have evolved to Homo sapiens and developed things they could never have imagined. In five years, you’ll be another unique version of yourself—making mistakes your past self wouldn’t, but also achieving things they couldn’t dream of.',
      'Second: People change people, but only if someone wants to change. You might have heard this before, but here’s another perspective: imagine you see an awareness ad urging you to reduce plastic use, and you change your habits because you’re convinced of the consequences of not doing so. Now, imagine you’re the one making the ad, but others don’t change because they aren’t convinced. The point is, if you find it reasonable to learn good habits from those around you, do it—but remember, what is “reasonable” is unique to you. If you wouldn’t change for someone else, don’t expect others to change for you.',
      'Three: No one really cares about what you do, how you look, what you wear, or how you smell. If people talk about you, it’s often because they want attention. Don’t give their insecurities your attention, and don’t overthink your own actions or appearance for their sake. In the end, whatever you do, don’t do it for someone else—or even just for yourself. Do it because you truly want to.',
      'In the end, not everything worth knowing can be found online or explained by someone else. Some answers and some questions are hidden within your own experiences, mistakes, and quiet moments of reflection. So, the next time you find yourself searching for guidance, remember to trust your “inner Google.” It’s a resource built uniquely by you, for you—one that grows richer with every challenge you face and every lesson you learn.',
      'Thanks for reading—here’s to trusting yourself a little more each day! Stay curious and keep exploring your own journey! :))',
    ],
  },
  {
    slug: 'when-the-questions-stay',
    title: 'When The Questions Stay',
    author: 'Isabella Wen',
    authorAvatar: 'https://res.cloudinary.com/dmp57h6qg/image/upload/v1767807950/isabella_wen_ez4tyj.png',
    initials: 'IW',
    date: '2025-06-22',
    formattedDate: 'Jun 22, 2025',
    tags: ['Poetry', "Things I Can't Google", 'Identity'],
    type: 'poetry',
    featured: true,
    issueBanner: 'THIS SUBMISSION WAS PART OF ISSUE 1, "THINGS I CAN\'T GOOGLE"',
    summary:
      'A poem about the midnight questions no search engine or map knows how to answer — grief, memory, and healing.',
    heroImage: {
      src: './images-icons/when-the-questions-stay.jpg',
      alt: 'child sitting atop a rock on the seashore',
      creditAuthor: 'Penny',
      creditUrl: 'https://pixabay.com/users/pen_ash-5526837/?utm_source=link-attribution&utm_medium=referral&utm_campaign=image&utm_content=4122312',
      creditPlatform: 'Pixabay',
      creditPlatformUrl: 'https://pixabay.com/',
    },
    stanzas: [
      [
        'I can ask how far the moon is,',
        'how deep the Mariana trench runs,',
        'how long it takes a broken bone to mend—',
        'but I can’t ask why',
        'I still flinch',
        'when kindness walks in.',
      ],
      [
        'Search engines don’t do',
        'the midnight version of me:',
        'barefoot on the kitchen tile,',
        'palms pressed to a silence',
        'too thick to swallow.',
        'No autocomplete for',
        'how do you know if you’re healing right?',
        'how much absence turns a person into a myth?',
      ],
      [
        'I can look up',
        'every stage of grief,',
        'but none of them mention',
        'the way joy makes me guilty',
        'or why I reread texts',
        'from people I no longer speak to',
        'like they hold the last trace',
        'of who I used to be.',
      ],
      [
        'Maps can find the route',
        'to the city I left,',
        'but not the version of myself',
        'that used to belong there.',
        'Not the way home',
        'when the house still stands',
        'but nothing inside',
        'remembers me.',
      ],
      [
        'I can learn the science',
        'of echo and orbit,',
        'but not',
        'what it means when someone leaves',
        'and still lives in your habits.',
        'Not how to let go',
        'without feeling like',
        'you’re unpeeling',
        'your own skin.',
      ],
      [
        'There is no URL',
        'for the way some memories',
        'arrive with both a smile',
        'and a bruise.',
        'No FAQ for',
        'how to love again',
        'when the last time',
        'burned the blueprint.',
      ],
      [
        'Some answers',
        'refuse the click.',
        'Some truths',
        'only come',
        'when you stop',
        'looking..',
      ],
    ],
  },
  {
    slug: 'be-yourself-in-3-easy-steps',
    title: 'Be Yourself In 3 Easy Steps',
    author: 'Yarit',
    authorAvatar: 'https://res.cloudinary.com/dmp57h6qg/image/upload/v1767808210/default_oocd8s.png',
    initials: 'Y',
    date: '2025-06-10',
    formattedDate: 'Jun 10, 2025',
    tags: ['Blog', "Things I Can't Google", 'Identity'],
    type: 'visual-blog',
    featured: true,
    issueBanner: 'THIS SUBMISSION WAS PART OF ISSUE 1, "THINGS I CAN\'T GOOGLE"',
    summary:
      'There is no secret three-step formula for authenticity — only stumbling, questioning, and choosing yourself along the way.',
    visualBlog: {
      openingQuote: '“Why are you trying so hard to fit in when you were born to stand out?” - Ian Wallace',
      introParagraphs: [
        'Looking for the magic list? Maybe you were expecting to find here a series of steps to discover yourself, shine, have style and be authentic. Sorry, this isn’t google. But I get it. I’ve Googled “how to be myself” too, like there’s some secret formula.',
        'There isn’t.',
      ],
      imageOne: {
        src: './images-icons/be-yourself-in-3-easy-steps/one.png',
        alt: 'person covering their eyes with their hands',
      },
      rowTwo: {
        left: 'Learning to be yourself is more about getting lost, stumbling, questioning everything, and somehow enjoying the process as you figure out what “being you” actually means, without losing your essence in the process.',
        centerImage: {
          src: './images-icons/be-yourself-in-3-easy-steps/two.png',
          alt: "picture of desk with stationary, tablet, keyboard, and paper on top of it, with the text 'How to be aesthetic' written on top",
        },
        right: 'Social media is full of guides and trends that promise to help you become your best self. But sometimes, they can take you further away from who you really are. It’s super common to find posts like: “How to dress for your body type”, “How to gain confidence in 5 days”, “How to be aesthetic”, or “How to be the coolest person in class.”',
      },
      rowThree: {
        leftImage: {
          src: './images-icons/be-yourself-in-3-easy-steps/three.png',
          alt: 'person playing an arcade game with their back facing the camera',
        },
        leftText: 'Everything seems to have a formula. And if you don’t fit into those formulas… you feel like you’re doing something wrong. Like you’re failing at the most basic thing: being yourself.',
        rightText: "Being yourself isn't always clear or easy. Some days you’ll feel complete, unstoppable. Other days you’ll feel confused, out of place, even scared. And that’s okay. It’s actually the most real thing that can happen. What matters is not living your life trying to squeeze into lists that don’t define you.",
        rightSmallImage: {
          src: './images-icons/be-yourself-in-3-easy-steps/four.png',
          alt: 'person eating ice cream out of a cup with their back facing the camera',
        },
        rightWideImage: {
          src: './images-icons/be-yourself-in-3-easy-steps/five.png',
          alt: 'BAJWA: Social media is causing Generation Z to lose their identity',
        },
      },
      rowFour: {
        image: {
          src: './images-icons/be-yourself-in-3-easy-steps/six.png',
          alt: 'people sitting underneath a tree with leaves scattered around them',
        },
        text: 'The truth is, there are no three steps to being yourself. Sometimes there are a thousand, sometimes none, and no matter how hard you search on Google, you won’t find the answer there. You find it while living, during a conversation with your friends, laughing with your family, or just doing something you love alone, without thinking of anything else.',
      },
      rowFive: {
        leftText: 'The internet might give you ideas, advice, even pretty quotes. But it won’t teach you what to do when none of those lists work. It won’t tell you how to have a bad day and still choose yourself, or how to mess up and not let that define you.',
        centerImage: {
          src: './images-icons/be-yourself-in-3-easy-steps/seven.png',
          alt: 'person taking a selfie in front of a mirror with a brown phone covering their face',
        },
        rightText: 'And it definitely won’t prepare you for that moment when you look at yourself in the mirror, no filter, no posing, not trying to be someone else, and still, somehow, manage to say: “Yeah. This is me. With my mistakes, my weird parts, my good days and bad ones. But it’s me. And that’s enough.”',
      },
      rowSix: {
        leftImage: {
          src: './images-icons/be-yourself-in-3-easy-steps/title.png',
          alt: 'people falling down',
        },
        leftText: 'So if you made it this far looking for a quick guide, I’ll leave you with a classic from someone who knew how to roll with the punches:',
        leftQuote: '“Make the plan. Execute the plan. Expect the plan to go off the rails. Throw away the plan.” — Leonard Snart',
        rightImage: {
          src: './images-icons/be-yourself-in-3-easy-steps/eight.png',
          alt: 'people forming a heart with their arms with the sun in the center',
        },
        rightText: 'Because in the end, being yourself isn’t a step, or a box to check. It’s everything you do when the plan falls apart… and you still decide to keep going.',
      },
    },
  },
  {
    slug: 'i-wish-i-were-older',
    title: "'I wish I were older'",
    author: 'Rashmi Nair',
    authorAvatar: 'https://res.cloudinary.com/dmp57h6qg/image/upload/v1767808211/rashmi_nair_n1ueih.png',
    initials: 'RN',
    date: '2025-03-03',
    formattedDate: 'Mar 3, 2025',
    tags: ['Poetry', "Things I Can't Google", 'Childhood'],
    type: 'poetry',
    featured: false,
    issueBanner: 'THIS SUBMISSION WAS PART OF ISSUE 1, "THINGS I CAN\'T GOOGLE"',
    summary:
      'From longing for the freedom of growing up to wishing the clock would rewind to playgrounds and unbothered scribbles.',
    heroImage: {
      src: './images-icons/i-wish-i-were-older.jpg',
      alt: "a baby's palm placed on top of an adult's palm",
      creditAuthor: 'skalekar1992',
      creditUrl: 'https://pixabay.com/users/skalekar1992-7886055/?utm_source=link-attribution&utm_medium=referral&utm_campaign=image&utm_content=3120717',
      creditPlatform: 'Pixabay',
      creditPlatformUrl: 'https://pixabay.com/',
    },
    stanzas: [
      [
        'I said, “I wish I were older”, but it went',
        'From crying over a scraped knee,',
        'And a push on the playground,',
        'To crying over texts left unseen,',
        'And the people I can never say a last goodbye to.',
      ],
      [
        'I said, “I wish I were older”, but it changed',
        'From being excited about growing,',
        'The excitement of being in control,',
        'And the freedom of moving out,',
        'To longing for the comforts of a true “home”,',
        'And a warmth that I can now only dream about.',
      ],
      [
        'I said “I wish I were older”, but she disappeared,',
        'The child who once asked a million questions',
        'About everything in and out of sight,',
        'To a grown-up, ignorant of the unknown,',
        'Stuck in a loop that drains them of their might.',
      ],
      [
        'I said, “I wish I were older”, because',
        'growing up seemed enticing: doing something 24/7 and infinite possibilities,',
        'But it’s all a scam: being a workaholic does more harm than good,',
        'And infinite choice is a euphemism for “liabilities”.',
      ],
      [
        'Now I say, “I wish I were younger”, because',
        'I just want to scribble on paper,',
        'Without worrying about judgement,',
        'And without a care in the world, because',
        'This fear of social exile is just another ailment.',
      ],
      [
        'Now I say, “I wish I were younger”, because',
        'I want the clock to rewind, to show me',
        'How I could’ve spent my time,',
        'Skip around in the playground, or',
        'Play pretend with toys,',
        'I just want to relive a life without this permanent frown.',
      ],
      [
        'Now I say, “I wish I were younger”,',
        'because I want to laugh at the silliest of things,',
        'Not pretend I’m fine when I’m clearly not.',
        'I wish I had never wished at all.',
      ],
    ],
  },
];

export const ABOUT_VALUES = [
  'Creativity',
  'Inclusion',
  'Youth Leadership',
  'Curiosity',
  'Open-mindedness',
  'Empathy',
  'Reflection',
];

export interface GuidelineSection {
  id: string;
  title: string;
  content:
    | { kind: 'paragraphs'; paragraphs: string[] }
    | { kind: 'list'; intro: string; items: string[]; outro?: string }
    | {
        kind: 'formatting';
      };
}

export const SUBMIT_GUIDELINES: GuidelineSection[] = [
  {
    id: 'originality',
    title: 'Originality & Ownership',
    content: {
      kind: 'paragraphs',
      paragraphs: [
        'All submissions must be original and created by you, without assistance from anyone besides the person submitting this form. Do not submit work that has been plagiarized or written by someone who isn’t the one directly sending this to us. Do not submit work generated or significantly modified by Artificial Intelligence. Remember, your work does not need to be "perfect" to be published! If we find that your work has been plagiarized or generated by AI, we reserve the right to reject the submission and not publish it on our platforms (social media and website) and/or magazine issues. If you reference another piece of work within your own work, please explicitly state this. If your work has been published elsewhere, please explicitly state this as well. By submitting, you confirm that you own the rights to the submitted work(s).',
      ],
    },
  },
  {
    id: 'content',
    title: 'Content Guidelines',
    content: {
      kind: 'list',
      intro: 'Submissions must not include NSFW ("Not Safe For Work") content, which includes content that contains:',
      items: [
        'Hate speech, discrimination, and/or harassment,',
        'Explicit violence, graphic, and/or sexual content,',
        'Content that promotes self-harm, abuse, and/or illegal activity, and',
        'Personal attacks or targeted harm toward individuals or groups.',
      ],
      outro:
        'We also strongly advise against the inclusion of foul language. If your piece does contain such language, please remove all instances of the same, since it can affect the likelihood of your submission being included within social media/web posts and/or magazine releases. Note that sensitive topics may be allowed only if the editorial team believes that they have been thoughtfully and responsibly discussed.',
    },
  },
  {
    id: 'values',
    title: 'Values',
    content: {
      kind: 'paragraphs',
      paragraphs: [
        'Unclassroom is built on respect, curiosity, and expression. Please uphold these values in your submission(s). In case your work violates these values and/or the spirit of these values, we may request you to rewrite your work. If your work still violates these values after the rewrite OR in more severe instances of such violations, the submission may be declined.',
      ],
    },
  },
  {
    id: 'editing',
    title: 'Editing & Review Process',
    content: {
      kind: 'paragraphs',
      paragraphs: [
        'Our editorial team reviews all submissions. Our aim is to preserve your voice and thoughts, but we may make minor tweaks (grammar, clarity, formatting) to fit our social media posts, web releases, and/or magazine issues. If we find that your submission violates one or more of our guidelines, we reserve the right to decline the submission. Do remember that we cannot upload/publish your submissions right after they are submitted, but we will do our best to publish them as soon as we can.',
      ],
    },
  },
  {
    id: 'formatting',
    title: 'Formatting & Length',
    content: {
      kind: 'formatting',
    },
  },
  {
    id: 'credits',
    title: 'Credits & Rights',
    content: {
      kind: 'paragraphs',
      paragraphs: [
        'You, the creator and submitter, will be fully credited. You will retain ownership of your work. If we wish to republish or use your work beyond our website/social media platforms, we will seek permission for the same.',
      ],
    },
  },
];

const NON_BODY_KEYS = new Set([
  'slug',
  'title',
  'author',
  'authorAvatar',
  'initials',
  'date',
  'formattedDate',
  'tags',
  'type',
  'issueBanner',
  'summary',
  'featured',
  'src',
  'alt',
  'url',
  'href',
  'creditAuthor',
  'creditUrl',
  'creditPlatform',
  'creditPlatformUrl',
  'image',
  'heroImage',
  'readTime',
  'readingTime',
  'readingTimeMinutes',
]);

function countWords(text: string): number {
  // Strip any HTML markup if future JSON entries store HTML body strings.
  const plain = text.replace(/<[^>]+>/g, ' ').trim();
  if (!plain) return 0;
  return plain.split(/\s+/).length;
}

function collectBodyWords(value: unknown, key?: string): number {
  if (key && (NON_BODY_KEYS.has(key) || /image|url|avatar|src|alt/i.test(key))) {
    return 0;
  }
  if (typeof value === 'string') {
    return countWords(value);
  }
  if (Array.isArray(value)) {
    return value.reduce((sum: number, item) => sum + collectBodyWords(item), 0);
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).reduce(
      (sum, [entryKey, entryVal]) => sum + collectBodyWords(entryVal, entryKey),
      0
    );
  }
  return 0;
}

export function getReadingTime(
  post: UnclassroomPost | Record<string, unknown>,
  wordsPerMinute = 200
): {
  minutes: number;
  words: number;
  label: string;
} {
  const words = collectBodyWords(post);
  const override = (post as { readingTimeMinutes?: unknown }).readingTimeMinutes;
  const minutes =
    typeof override === 'number' && Number.isFinite(override) && override > 0
      ? Math.max(1, Math.round(override))
      : Math.max(1, Math.ceil(words / wordsPerMinute));

  return {
    minutes,
    words,
    label: `${minutes} min read`,
  };
}

