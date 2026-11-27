-- Rance Polyglot Engine — Lua Quest Reward & Streak Multiplier Rules
-- Used as the live Lua challenge & game-loop scripting module in Rance.

local RanceQuests = {
  base_xp = {
    problem_set = 120,
    teach_back = 140,
    code_build = 185,
    boss_viva = 300
  }
}

function RanceQuests.calculate_reward(quest_type, streak_days, score_pct)
  local base = RanceQuests.base_xp[quest_type] or 100
  local streak_bonus = math.min(streak_days * 5, 50)
  local accuracy_mult = (score_pct >= 90) and 1.15 or 1.0
  return math.floor((base + streak_bonus) * accuracy_mult)
end

local reward = RanceQuests.calculate_reward("code_build", 6, 94)
print("Rance Lua Quest Reward: +" .. reward .. " XP")
