// Rance Polyglot Engine — Java Proof Vault Claim Verifier
// Reference OOP verifier used in Rance's Java Coding Lab track.

public class JavaVerifier {
    public static String evaluateTier(int freshSources, boolean vivaPassed) {
        if (freshSources >= 3 && vivaPassed) {
            return "Verified";
        } else if (freshSources >= 2) {
            return "Strong";
        } else if (freshSources >= 1) {
            return "Starter";
        }
        return "Locked";
    }

    public static void main(String[] args) {
        String tier = evaluateTier(3, true);
        System.out.println("Rance Java Verifier -> Tier: " + tier);
    }
}
