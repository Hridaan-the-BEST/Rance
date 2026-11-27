export type CodingLanguageId =
  | 'python'
  | 'cpp'
  | 'c'
  | 'lua'
  | 'java'
  | 'javascript'
  | 'html-css';

export interface LanguageMeta {
  id: CodingLanguageId;
  label: string;
  shortTag: string;
  runtimeBadge: string;
  accentClass: string;
  fileName: string;
}

export interface CodingChallenge {
  id: string;
  templateKey: string;
  language: CodingLanguageId;
  title: string;
  difficulty: 'Starter' | 'Builder' | 'Pro';
  xpReward: number;
  summary: string;
  taskPrompt: string;
  hint: string;
  expectedOutputContains: string;
  starterCode: string;
  isAiGenerated?: boolean;
}

export const CODING_LANGUAGES: LanguageMeta[] = [
  {
    id: 'python',
    label: 'Python',
    shortTag: 'PY',
    runtimeBadge: 'Live Python 3 Server',
    accentClass: 'text-emerald-400',
    fileName: 'main.py',
  },
  {
    id: 'cpp',
    label: 'C++',
    shortTag: 'C++',
    runtimeBadge: 'Live G++ Compiler',
    accentClass: 'text-sky-400',
    fileName: 'main.cpp',
  },
  {
    id: 'c',
    label: 'C',
    shortTag: 'C',
    runtimeBadge: 'Live GCC Compiler',
    accentClass: 'text-cyan-400',
    fileName: 'main.c',
  },
  {
    id: 'lua',
    label: 'Lua',
    shortTag: 'LUA',
    runtimeBadge: 'Rance Lua Sandbox',
    accentClass: 'text-violet-400',
    fileName: 'quests.lua',
  },
  {
    id: 'java',
    label: 'Java',
    shortTag: 'JAVA',
    runtimeBadge: 'Rance Java Sandbox',
    accentClass: 'text-amber-400',
    fileName: 'Main.java',
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    shortTag: 'JS',
    runtimeBadge: 'Live Node.js Server',
    accentClass: 'text-yellow-300',
    fileName: 'main.mjs',
  },
  {
    id: 'html-css',
    label: 'HTML / CSS',
    shortTag: 'CSS',
    runtimeBadge: 'Live Browser Preview',
    accentClass: 'text-pink-400',
    fileName: 'card.html',
  },
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickOne<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

type ChallengeFactory = () => CodingChallenge;

const PYTHON_FACTORIES: { key: string; make: ChallengeFactory }[] = [
  {
    key: 'py-two-sum',
    make: () => {
      const a = randInt(3, 14);
      const b = randInt(15, 29);
      const c = randInt(31, 45);
      const d = randInt(46, 62);
      const arr = [a, b, c, d];
      const idx1 = randInt(0, 1);
      const idx2 = randInt(2, 3);
      const target = arr[idx1] + arr[idx2];
      return {
        id: `py-two-sum-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'py-two-sum',
        language: 'python',
        title: `Two-Sum Target (${target})`,
        difficulty: 'Starter',
        xpReward: 190,
        summary: 'Write an O(n) dictionary lookup to find the two indices that sum to the target.',
        taskPrompt: `Complete two_sum(nums, target) so it returns [${idx1}, ${idx2}] for nums = [${arr.join(', ')}] and target = ${target}.`,
        hint: 'Loop with enumerate(nums), compute needed = target - value, check if needed is already in your seen dict, otherwise store seen[value] = i.',
        expectedOutputContains: `[${idx1}, ${idx2}]`,
        starterCode: `# Rance Coding Lab — Python 3 (Unsolved Challenge)
def two_sum(nums, target):
    # TODO: Return the pair of indices [i, j] whose values add up to target
    return []

scores = [${arr.join(', ')}]
result = two_sum(scores, ${target})
print("Matched indices:", result)
`,
      };
    },
  },
  {
    key: 'py-even-filter-sum',
    make: () => {
      const nums = Array.from({ length: 6 }, () => randInt(4, 28));
      const threshold = randInt(9, 16);
      const expected = nums.filter((n) => n % 2 === 0 && n > threshold).reduce((s, n) => s + n, 0);
      // Guarantee non-zero by ensuring at least one valid even number > threshold
      if (expected === 0) {
        nums[0] = threshold % 2 === 0 ? threshold + 2 : threshold + 3;
      }
      const finalSum = nums.filter((n) => n % 2 === 0 && n > threshold).reduce((s, n) => s + n, 0);
      return {
        id: `py-even-sum-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'py-even-filter-sum',
        language: 'python',
        title: `Filtered Even Sum (> ${threshold})`,
        difficulty: 'Starter',
        xpReward: 185,
        summary: 'Filter a dynamic list of telemetry numbers and sum only qualifying values.',
        taskPrompt: `Implement sum_qualifying(values, limit) to sum all EVEN numbers strictly greater than ${threshold}. Print "Total: ${finalSum}".`,
        hint: 'Use sum(n for n in values if n % 2 == 0 and n > limit).',
        expectedOutputContains: `Total: ${finalSum}`,
        starterCode: `# Rance Coding Lab — Python 3 (Unsolved Challenge)
def sum_qualifying(values, limit):
    # TODO: Return the sum of all EVEN numbers strictly greater than limit
    return 0

data = [${nums.join(', ')}]
ans = sum_qualifying(data, ${threshold})
print(f"Total: {ans}")
`,
      };
    },
  },
  {
    key: 'py-vowel-counter',
    make: () => {
      const words = [
        'quantum',
        'algorithm',
        'education',
        'constellation',
        'architecture',
        'velocity',
        'synthesis',
      ];
      const w1 = pickOne(words);
      const w2 = pickOne(words.filter((w) => w !== w1));
      const phrase = `${w1} ${w2}`;
      const count = [...phrase.toLowerCase()].filter((ch) => 'aeiou'.includes(ch)).length;
      return {
        id: `py-vowels-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'py-vowel-counter',
        language: 'python',
        title: 'String Vowel Analyzer',
        difficulty: 'Builder',
        xpReward: 205,
        summary: 'Parse a freshly generated phrase and count total vowels accurately.',
        taskPrompt: `Complete count_vowels(text) so it returns the exact number of vowels (a, e, i, o, u) in "${phrase}".`,
        hint: 'Convert text to .lower() and count characters present in "aeiou".',
        expectedOutputContains: `Vowels: ${count}`,
        starterCode: `# Rance Coding Lab — Python 3 (Unsolved Challenge)
def count_vowels(text):
    # TODO: Count how many vowels (a, e, i, o, u) appear in text (case-insensitive)
    return 0

phrase = "${phrase}"
print("Vowels:", count_vowels(phrase))
`,
      };
    },
  },
  {
    key: 'py-weighted-score',
    make: () => {
      const quiz = randInt(68, 92);
      const lab = randInt(72, 96);
      const finalExam = randInt(70, 95);
      const weighted = Math.round(quiz * 0.25 + lab * 0.35 + finalExam * 0.4);
      return {
        id: `py-weighted-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'py-weighted-score',
        language: 'python',
        title: 'Weighted Exam Predictor',
        difficulty: 'Builder',
        xpReward: 215,
        summary: 'Compute a rounded weighted course grade from three randomized score components.',
        taskPrompt: `Calculate round(quiz * 0.25 + lab * 0.35 + exam * 0.40) for (${quiz}, ${lab}, ${finalExam}) and print "Final Grade: ${weighted}%".`,
        hint: 'Multiply each component by its decimal weight (0.25, 0.35, 0.40), sum them, and wrap with round(...).',
        expectedOutputContains: `Final Grade: ${weighted}%`,
        starterCode: `# Rance Coding Lab — Python 3 (Unsolved Challenge)
def predict_grade(quiz, lab, exam):
    # TODO: Compute rounded weighted grade (25% quiz, 35% lab, 40% exam)
    return 0

score = predict_grade(${quiz}, ${lab}, ${finalExam})
print(f"Final Grade: {score}%")
`,
      };
    },
  },
];

const CPP_FACTORIES: { key: string; make: ChallengeFactory }[] = [
  {
    key: 'cpp-xp-sum',
    make: () => {
      const quests = [randInt(110, 190), randInt(160, 240), randInt(200, 310), randInt(130, 220)];
      const total = quests.reduce((a, b) => a + b, 0);
      return {
        id: `cpp-xp-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'cpp-xp-sum',
        language: 'cpp',
        title: 'C++ Vector XP Aggregator',
        difficulty: 'Starter',
        xpReward: 200,
        summary: 'Write real C++17 loop or STL logic to sum a dynamic vector of quest rewards.',
        taskPrompt: `Implement sum_xp(const std::vector<int>& quests) so it prints "Total XP: ${total}".`,
        hint: 'Loop over `for (int x : quests) total += x;` or use `std::accumulate(quests.begin(), quests.end(), 0);`.',
        expectedOutputContains: `Total XP: ${total}`,
        starterCode: `// Rance Coding Lab — C++17 (Unsolved Challenge)
#include <iostream>
#include <vector>

int sum_xp(const std::vector<int>& quests) {
    // TODO: Sum all integers in the quests vector and return the total
    return 0;
}

int main() {
    std::vector<int> quests = {${quests.join(', ')}};
    std::cout << "Total XP: " << sum_xp(quests) << "\\n";
    return 0;
}
`,
      };
    },
  },
  {
    key: 'cpp-fib-dp',
    make: () => {
      const n = randInt(9, 15);
      let a = 0;
      let b = 1;
      for (let i = 2; i <= n; i++) {
        const next = a + b;
        a = b;
        b = next;
      }
      return {
        id: `cpp-fib-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'cpp-fib-dp',
        language: 'cpp',
        title: `C++ DP Fibonacci (n=${n})`,
        difficulty: 'Pro',
        xpReward: 230,
        summary: 'Implement bottom-up O(n) dynamic programming in C++17 without slow recursion.',
        taskPrompt: `Complete fib(int n) so it returns ${b} for n = ${n}, printing "fib(${n}) = ${b}".`,
        hint: 'Create std::vector<long long> dp(n + 1, 0); set dp[1] = 1; then loop i from 2 to n with dp[i] = dp[i-1] + dp[i-2].',
        expectedOutputContains: `fib(${n}) = ${b}`,
        starterCode: `// Rance Coding Lab — C++17 (Unsolved Challenge)
#include <iostream>
#include <vector>

long long fib(int n) {
    // TODO: Compute the nth Fibonacci number using O(n) dynamic programming
    return 0;
}

int main() {
    int n = ${n};
    std::cout << "fib(" << n << ") = " << fib(n) << "\\n";
    return 0;
}
`,
      };
    },
  },
  {
    key: 'cpp-max-gap',
    make: () => {
      const vals = Array.from({ length: 5 }, () => randInt(12, 98));
      const span = Math.max(...vals) - Math.min(...vals);
      return {
        id: `cpp-span-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'cpp-max-gap',
        language: 'cpp',
        title: 'C++ Score Range Analyzer',
        difficulty: 'Builder',
        xpReward: 210,
        summary: 'Find the exact difference between the highest and lowest scores in a vector.',
        taskPrompt: `Complete score_span() for {${vals.join(', ')}} so it prints "Range: ${span}".`,
        hint: 'Track min_val and max_val starting at v[0], iterate through v, then return max_val - min_val.',
        expectedOutputContains: `Range: ${span}`,
        starterCode: `// Rance Coding Lab — C++17 (Unsolved Challenge)
#include <iostream>
#include <vector>

int score_span(const std::vector<int>& v) {
    // TODO: Return (maximum element - minimum element)
    return 0;
}

int main() {
    std::vector<int> scores = {${vals.join(', ')}};
    std::cout << "Range: " << score_span(scores) << "\\n";
    return 0;
}
`,
      };
    },
  },
];

const C_FACTORIES: { key: string; make: ChallengeFactory }[] = [
  {
    key: 'c-xor-checksum',
    make: () => {
      const bytes = Array.from({ length: 4 }, () => randInt(10, 95));
      const xorVal = bytes.reduce((acc, b) => acc ^ b, 0);
      return {
        id: `c-xor-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'c-xor-checksum',
        language: 'c',
        title: 'C Bitwise XOR Checksum',
        difficulty: 'Builder',
        xpReward: 205,
        summary: 'Compute a low-level bitwise XOR packet checksum in C11 using pointer/array iteration.',
        taskPrompt: `Complete xor_checksum() for {${bytes.join(', ')}} so it prints "Checksum: ${xorVal}".`,
        hint: 'Initialize int acc = 0; loop from i = 0 to len - 1 and apply acc ^= arr[i]; then return acc.',
        expectedOutputContains: `Checksum: ${xorVal}`,
        starterCode: `/* Rance Coding Lab — C11 (Unsolved Challenge) */
#include <stdio.h>

int xor_checksum(const int *arr, int len) {
    /* TODO: XOR every element in arr together and return the result */
    return 0;
}

int main(void) {
    int packet[] = {${bytes.join(', ')}};
    int result = xor_checksum(packet, 4);
    printf("Checksum: %d\\n", result);
    return 0;
}
`,
      };
    },
  },
  {
    key: 'c-factorial',
    make: () => {
      const n = randInt(5, 9);
      let fact = 1;
      for (let i = 2; i <= n; i++) fact *= i;
      return {
        id: `c-fact-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'c-factorial',
        language: 'c',
        title: `C Iterative Factorial (${n}!)`,
        difficulty: 'Starter',
        xpReward: 195,
        summary: 'Implement an overflow-safe unsigned long factorial loop compiled natively with GCC.',
        taskPrompt: `Complete factorial(int n) so it prints "${n}! = ${fact}".`,
        hint: 'Start with unsigned long res = 1; multiply res *= i for i from 2 through n.',
        expectedOutputContains: `${n}! = ${fact}`,
        starterCode: `/* Rance Coding Lab — C11 (Unsolved Challenge) */
#include <stdio.h>

unsigned long factorial(int n) {
    /* TODO: Compute n! iteratively and return it */
    return 0;
}

int main(void) {
    int n = ${n};
    printf("%d! = %lu\\n", n, factorial(n));
    return 0;
}
`,
      };
    },
  },
  {
    key: 'c-array-count',
    make: () => {
      const scores = Array.from({ length: 6 }, () => randInt(55, 99));
      const cutoff = randInt(72, 85);
      const count = scores.filter((s) => s >= cutoff).length;
      return {
        id: `c-count-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'c-array-count',
        language: 'c',
        title: `C Passing Score Counter (>= ${cutoff})`,
        difficulty: 'Starter',
        xpReward: 190,
        summary: 'Traverse a C array to count how many exam scores meet or exceed a random cutoff.',
        taskPrompt: `Implement count_passing() for cutoff ${cutoff} so it prints "Passing: ${count}".`,
        hint: 'Increment a counter inside a for loop whenever scores[i] >= cutoff.',
        expectedOutputContains: `Passing: ${count}`,
        starterCode: `/* Rance Coding Lab — C11 (Unsolved Challenge) */
#include <stdio.h>

int count_passing(const int *scores, int len, int cutoff) {
    /* TODO: Count how many elements are >= cutoff */
    return 0;
}

int main(void) {
    int scores[] = {${scores.join(', ')}};
    printf("Passing: %d\\n", count_passing(scores, 6, ${cutoff}));
    return 0;
}
`,
      };
    },
  },
];

const LUA_FACTORIES: { key: string; make: ChallengeFactory }[] = [
  {
    key: 'lua-streak-bonus',
    make: () => {
      const base = pickOne([140, 160, 185, 210]);
      const streak = randInt(4, 12);
      const bonus = Math.min(streak * 5, 45);
      const total = base + bonus;
      return {
        id: `lua-streak-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'lua-streak-bonus',
        language: 'lua',
        title: `Lua Streak Multiplier (${streak}d)`,
        difficulty: 'Starter',
        xpReward: 185,
        summary: 'Write Lua game-loop reward logic capped at a maximum streak bonus.',
        taskPrompt: `Complete calc_reward(base_xp, streak_days) adding min(streak_days * 5, 45) so it prints "Reward: ${total} XP".`,
        hint: 'Use `local bonus = math.min(streak_days * 5, 45)` and return `base_xp + bonus`.',
        expectedOutputContains: `Reward: ${total} XP`,
        starterCode: `-- Rance Coding Lab — Lua 5.4 (Unsolved Challenge)
local function calc_reward(base_xp, streak_days)
  -- TODO: Add math.min(streak_days * 5, 45) to base_xp and return total
  return 0
end

local total = calc_reward(${base}, ${streak})
print("Reward: " .. total .. " XP")
`,
      };
    },
  },
  {
    key: 'lua-table-sum',
    make: () => {
      const loot = [randInt(15, 40), randInt(20, 55), randInt(10, 35), randInt(25, 60)];
      const sum = loot.reduce((a, b) => a + b, 0);
      return {
        id: `lua-table-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'lua-table-sum',
        language: 'lua',
        title: 'Lua Table Inventory Sum',
        difficulty: 'Builder',
        xpReward: 195,
        summary: 'Iterate over a Lua 1-indexed array table using ipairs to compute total points.',
        taskPrompt: `Implement sum_table(t) for {${loot.join(', ')}} so it prints "Points: ${sum}".`,
        hint: 'Use `for _, v in ipairs(t) do total = total + v end`.',
        expectedOutputContains: `Points: ${sum}`,
        starterCode: `-- Rance Coding Lab — Lua 5.4 (Unsolved Challenge)
local function sum_table(t)
  -- TODO: Sum all values in Lua table t using ipairs
  return 0
end

local items = {${loot.join(', ')}}
print("Points: " .. sum_table(items))
`,
      };
    },
  },
];

const JAVA_FACTORIES: { key: string; make: ChallengeFactory }[] = [
  {
    key: 'java-tier-check',
    make: () => {
      const projects = randInt(2, 5);
      const viva = projects >= 3;
      const expected = projects >= 3 && viva ? 'Verified' : 'Starter';
      return {
        id: `java-tier-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'java-tier-check',
        language: 'java',
        title: 'Java Proof Tier Classifier',
        difficulty: 'Builder',
        xpReward: 195,
        summary: 'Implement object-oriented decision rules in Java to classify student verification tiers.',
        taskPrompt: `Complete checkTier(int projects, boolean vivaPassed) returning "Verified" if projects >= 3 && vivaPassed, else "Starter" if projects >= 1, else "Locked". Expected: "Tier: ${expected}".`,
        hint: 'Use an if-statement checking `(projects >= 3 && vivaPassed)` first, then `projects >= 1`.',
        expectedOutputContains: `Tier: ${expected}`,
        starterCode: `// Rance Coding Lab — Java 21 (Unsolved Challenge)
public class Main {
    public static String checkTier(int projects, boolean vivaPassed) {
        // TODO: Return "Verified" when projects >= 3 && vivaPassed, "Starter" when >= 1, else "Locked"
        return "";
    }

    public static void main(String[] args) {
        System.out.println("Tier: " + checkTier(${projects}, ${viva}));
    }
}
`,
      };
    },
  },
  {
    key: 'java-max-score',
    make: () => {
      const arr = Array.from({ length: 5 }, () => randInt(61, 99));
      const best = Math.max(...arr);
      return {
        id: `java-max-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'java-max-score',
        language: 'java',
        title: 'Java Top Exam Score Finder',
        difficulty: 'Starter',
        xpReward: 190,
        summary: 'Scan an integer array in Java to return the peak score without hardcoded answers.',
        taskPrompt: `Complete findBest(int[] scores) for {${arr.join(', ')}} so it prints "Best: ${best}".`,
        hint: 'Initialize `int best = scores[0];` and loop through `scores`, updating `best` whenever `s > best`.',
        expectedOutputContains: `Best: ${best}`,
        starterCode: `// Rance Coding Lab — Java 21 (Unsolved Challenge)
public class Main {
    public static int findBest(int[] scores) {
        // TODO: Return the maximum integer inside scores
        return 0;
    }

    public static void main(String[] args) {
        int[] scores = {${arr.join(', ')}};
        System.out.println("Best: " + findBest(scores));
    }
}
`,
      };
    },
  },
];

const JS_FACTORIES: { key: string; make: ChallengeFactory }[] = [
  {
    key: 'js-verified-avg',
    make: () => {
      const s1 = randInt(78, 96);
      const s2 = randInt(72, 94);
      const s3 = randInt(60, 88);
      const s4 = randInt(80, 98);
      const avg = Math.round((s1 + s2 + s4) / 3);
      return {
        id: `js-avg-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'js-verified-avg',
        language: 'javascript',
        title: 'JS Verified Skills Average',
        difficulty: 'Starter',
        xpReward: 185,
        summary: 'Use modern JavaScript .filter() and .reduce() to average only verified skills.',
        taskPrompt: `Implement verifiedAverage(skills) to return the Math.round() average of skills where verified === true. Expected: "Verified Avg: ${avg}%".`,
        hint: 'Filter with `s => s.verified`, sum with `.reduce((a, s) => a + s.score, 0)`, divide by length, and apply `Math.round`.',
        expectedOutputContains: `Verified Avg: ${avg}%`,
        starterCode: `// Rance Coding Lab — Node.js JavaScript (Unsolved Challenge)
function verifiedAverage(skills) {
  // TODO: Filter verified skills and return their Math.round() average score
  return 0;
}

const skills = [
  { name: 'Python', score: ${s1}, verified: true },
  { name: 'C++', score: ${s2}, verified: true },
  { name: 'Draft Notes', score: ${s3}, verified: false },
  { name: 'CSS Layout', score: ${s4}, verified: true },
];

console.log(\`Verified Avg: \${verifiedAverage(skills)}%\`);
`,
      };
    },
  },
  {
    key: 'js-unique-tags',
    make: () => {
      const pool = ['python', 'cpp', 'lua', 'java', 'css', 'math', 'physics', 'algo'];
      const chosen = [pool[randInt(0, 2)], pool[randInt(3, 5)], pool[randInt(6, 7)]];
      const input = [chosen[0], chosen[1], chosen[0], chosen[2], chosen[1]];
      const expected = [...new Set(input)].sort().join(', ');
      return {
        id: `js-uniq-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'js-unique-tags',
        language: 'javascript',
        title: 'JS Deduplicate & Sort Tags',
        difficulty: 'Builder',
        xpReward: 200,
        summary: 'Remove duplicate subject tags and sort them alphabetically in ES2024 JavaScript.',
        taskPrompt: `Complete cleanTags(tags) so it returns deduplicated, alphabetically sorted tags joined by ", ". Expected: "${expected}".`,
        hint: 'Use `[...new Set(tags)].sort().join(", ")`.',
        expectedOutputContains: expected,
        starterCode: `// Rance Coding Lab — Node.js JavaScript (Unsolved Challenge)
function cleanTags(tags) {
  // TODO: Remove duplicates, sort alphabetically, and join with ", "
  return '';
}

const raw = ${JSON.stringify(input)};
console.log('Tags:', cleanTags(raw));
`,
      };
    },
  },
  {
    key: 'js-study-hours',
    make: () => {
      const mins = [randInt(25, 55), randInt(30, 65), randInt(20, 50), randInt(35, 70)];
      const totalMins = mins.reduce((a, b) => a + b, 0);
      const hrs = Math.floor(totalMins / 60);
      const rem = totalMins % 60;
      const expected = `${hrs}h ${rem}m`;
      return {
        id: `js-time-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'js-study-hours',
        language: 'javascript',
        title: 'JS Study Session Formatter',
        difficulty: 'Starter',
        xpReward: 190,
        summary: 'Convert a randomized array of study session minutes into a clean "Xh Ym" string.',
        taskPrompt: `Implement formatStudyTime(minutesList) for [${mins.join(', ')}] so it prints "Total Focus: ${expected}".`,
        hint: 'Sum the array, then compute `Math.floor(total / 60)` for hours and `total % 60` for remaining minutes.',
        expectedOutputContains: `Total Focus: ${expected}`,
        starterCode: `// Rance Coding Lab — Node.js JavaScript (Unsolved Challenge)
function formatStudyTime(minutesList) {
  // TODO: Sum minutes and format as "Xh Ym" (e.g., "2h 15m")
  return '0h 0m';
}

const sessions = [${mins.join(', ')}];
console.log('Total Focus:', formatStudyTime(sessions));
`,
      };
    },
  },
];

const HTML_CSS_FACTORIES: { key: string; make: ChallengeFactory }[] = [
  {
    key: 'css-study-badge',
    make: () => {
      const rank = pickOne(['Cosmic Scholar', 'Polyglot Builder', 'Exam Strategist', 'Code Architect']);
      const targetXp = randInt(1250, 4800);
      const accent = pickOne(['#c084fc', '#f472b6', '#38bdf8', '#34d399']);
      return {
        id: `css-badge-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'css-study-badge',
        language: 'html-css',
        title: `Design "${rank}" Badge`,
        difficulty: 'Starter',
        xpReward: 185,
        summary: 'Build a real styled HTML/CSS student badge card from an unfinished template.',
        taskPrompt: `Finish the HTML card so it displays "${rank}" and "${targetXp} XP", and style .badge with background or border using ${accent}.`,
        hint: `Add "${rank}" inside <h1>, "${targetXp} XP" inside .xp, and include ${accent} in your CSS.`,
        expectedOutputContains: `${rank}`,
        starterCode: `<!doctype html>
<html>
<head>
<style>
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center;
    background: #090517; color: #f8fafc; font-family: system-ui, sans-serif;
  }
  .badge {
    width: 300px; padding: 24px; border-radius: 16px;
    background: #150e31;
    /* TODO: Add a glowing border using ${accent} and clean box-shadow */
  }
</style>
</head>
<body>
  <div class="badge">
    <div style="font-size:11px; letter-spacing:0.12em; color:${accent};">RANCE STUDENT</div>
    <!-- TODO: Add an <h1> with "${rank}" and a <p class="xp"> showing "${targetXp} XP" -->
    <h1>TODO: Replace Title</h1>
    <p class="xp">0 XP</p>
  </div>
</body>
</html>
`,
      };
    },
  },
  {
    key: 'css-progress-widget',
    make: () => {
      const pct = randInt(68, 96);
      const subject = pickOne(['Calculus BC', 'Algorithms', 'Physics HL', 'Organic Chem']);
      return {
        id: `css-prog-${Date.now()}-${randInt(10, 99)}`,
        templateKey: 'css-progress-widget',
        language: 'html-css',
        title: `${subject} Progress Widget (${pct}%)`,
        difficulty: 'Builder',
        xpReward: 195,
        summary: 'Style a cosmic study progress meter with an accurate CSS width fill.',
        taskPrompt: `Update the HTML & CSS so the card shows "${subject}" and sets .fill width to ${pct}%.`,
        hint: `Change width: 0% to width: ${pct}% in .fill and put "${subject}" in the heading.`,
        expectedOutputContains: `${pct}%`,
        starterCode: `<!doctype html>
<html>
<head>
<style>
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center;
    background: #090517; color: #f8fafc; font-family: system-ui, sans-serif;
  }
  .panel {
    width: 320px; padding: 22px; border-radius: 16px;
    background: #160f33; border: 1px solid rgba(192, 132, 252, 0.35);
  }
  .track { height: 10px; border-radius: 999px; background: rgba(255,255,255,0.1); overflow: hidden; margin-top: 12px; }
  .fill {
    /* TODO: Change width to ${pct}% */
    width: 0%;
    height: 100%;
    background: linear-gradient(90deg, #9333ea, #ec4899);
  }
</style>
</head>
<body>
  <div class="panel">
    <!-- TODO: Replace with "${subject}" and show "${pct}% Mastery" -->
    <strong>Subject Name</strong>
    <div class="track"><div class="fill"></div></div>
    <p style="font-size:12px; color:#cbd5e1; margin-top:10px;">0% Mastery</p>
  </div>
</body>
</html>
`,
      };
    },
  },
];

const FACTORY_MAP: Record<CodingLanguageId, { key: string; make: ChallengeFactory }[]> = {
  python: PYTHON_FACTORIES,
  cpp: CPP_FACTORIES,
  c: C_FACTORIES,
  lua: LUA_FACTORIES,
  java: JAVA_FACTORIES,
  javascript: JS_FACTORIES,
  'html-css': HTML_CSS_FACTORIES,
};

/**
 * Generates a brand-new, unpredictable unsolved coding challenge for the chosen language.
 * Avoids repeating the previous templateKey whenever possible, and randomizes all inputs.
 */
export function generateRandomChallenge(
  language: CodingLanguageId,
  excludeTemplateKey?: string
): CodingChallenge {
  const pool = FACTORY_MAP[language] || PYTHON_FACTORIES;
  const candidates =
    pool.length > 1 && excludeTemplateKey
      ? pool.filter((item) => item.key !== excludeTemplateKey)
      : pool;
  const picked = pickOne(candidates);
  return picked.make();
}

/**
 * Generates a fresh randomized batch of 3 unsolved challenges for a given language
 * so the student always sees varied, unpredictable problems.
 */
export function generateRandomChallengeSet(language: CodingLanguageId): CodingChallenge[] {
  const pool = FACTORY_MAP[language] || PYTHON_FACTORIES;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 3).map((item) => item.make());
}
