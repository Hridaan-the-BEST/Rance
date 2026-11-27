// Rance Polyglot Engine — C++ Performance & XP Curve Benchmark
// Compiled natively with g++ on the Rance server.
#include <iostream>
#include <vector>
#include <numeric>
#include <cmath>

struct LevelStats {
    int level;
    int xp_into_level;
    int xp_for_next;
};

LevelStats compute_level(int total_xp) {
    int level = (total_xp / 500) + 1;
    int into = total_xp % 500;
    return {level, into, 500};
}

int main() {
    std::vector<int> artifact_xp = {120, 185, 220, 300};
    int total = std::accumulate(artifact_xp.begin(), artifact_xp.end(), 0);
    LevelStats stats = compute_level(total);
    std::cout << "Rance C++ Engine -> Total XP: " << total
              << " | Level " << stats.level
              << " (" << stats.xp_into_level << "/" << stats.xp_for_next << ")\n";
    return 0;
}
