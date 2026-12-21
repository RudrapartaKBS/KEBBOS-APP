import com.kebbos.customer.NavigationPolicy;
import static com.kebbos.customer.NavigationPolicy.Destination.*;

public final class NavigationPolicyTest {
    private static void check(NavigationPolicy p, String url, NavigationPolicy.Destination expected) {
        if (p.classify(url) != expected) throw new AssertionError(url);
    }
    public static void main(String[] args) {
        NavigationPolicy p = new NavigationPolicy("https://pos.example.com/customer");
        if (!p.configured()) throw new AssertionError("configuration");
        check(p, "https://pos.example.com/customer?payment=return", CUSTOMER);
        check(p, "https://pos.example.com/api/orders", BLOCK);
        check(p, "https://pos.example.com.evil.test/customer", EXTERNAL);
        check(p, "https://checkout.stripe.com/c/pay", STRIPE);
        check(p, "http://pos.example.com/customer", BLOCK);
        check(p, "file:///etc/passwd", BLOCK);
        check(p, "https://user@pos.example.com/customer", BLOCK);
        System.out.println("Navigation policy tests passed");
    }
}
