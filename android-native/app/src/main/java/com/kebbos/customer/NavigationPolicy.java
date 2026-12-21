package com.kebbos.customer;

import java.net.URI;
import java.util.Locale;

public final class NavigationPolicy {
    public enum Destination { CUSTOMER, STRIPE, EXTERNAL, BLOCK }
    private final URI customer;

    public NavigationPolicy(String url) {
        customer = parse(url);
    }

    private static URI parse(String value) {
        try {
            URI uri = new URI(value);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
                || uri.getRawUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443)) return null;
            return uri;
        } catch (Exception ignored) { return null; }
    }

    public Destination classify(String value) {
        URI uri = parse(value);
        if (uri == null) return Destination.BLOCK;
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        if (customer != null && host.equalsIgnoreCase(customer.getHost())) {
            return "/customer".equals(uri.getRawPath()) ? Destination.CUSTOMER : Destination.BLOCK;
        }
        if ("checkout.stripe.com".equals(host)) return Destination.STRIPE;
        return Destination.EXTERNAL;
    }

    public boolean configured() {
        return customer != null && "/customer".equals(customer.getRawPath());
    }
}
