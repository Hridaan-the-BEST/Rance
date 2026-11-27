/* Rance Polyglot Engine — C Fast Proof-Receipt Checksum (FNV-1a 32-bit)
 * Compiled natively with gcc on the Rance server.
 */
#include <stdio.h>
#include <stdint.h>

uint32_t rance_proof_hash(const char *str) {
    uint32_t hash = 2166136261u;
    while (*str) {
        hash ^= (uint8_t)(*str++);
        hash *= 16777619u;
    }
    return hash;
}

int main(int argc, char **argv) {
    const char *receipt = (argc > 1) ? argv[1] : "RANCE-ART-401-VERIFIED";
    printf("Rance C Receipt Hash [%s]: 0x%08X\n", receipt, rance_proof_hash(receipt));
    return 0;
}
