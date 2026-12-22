package com.kebbos.customer;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONTokener;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;

/** Same-origin HTTPS client. The POS issues the device session; keep it private to the app. */
final class PosClient {
    private final String origin;
    private final SharedPreferences prefs;

    PosClient(Context context, String customerUrl) {
        URI uri = URI.create(customerUrl);
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null)
            throw new IllegalArgumentException("HTTPS POS origin required");
        origin = uri.getScheme() + "://" + uri.getAuthority();
        prefs = context.getSharedPreferences("pos_session", Context.MODE_PRIVATE);
    }

    Object get(String path) throws Exception { return request(path, null); }
    Object post(String path, JSONObject data) throws Exception { return request(path, data); }

    private Object request(String path, JSONObject data) throws Exception {
        if (!path.startsWith("/") || path.contains("..") || path.startsWith("//"))
            throw new IllegalArgumentException("Invalid API path");
        HttpURLConnection conn = (HttpURLConnection) URI.create(origin + "/api/customer" + path).toURL().openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(20000);
        conn.setRequestProperty("Accept", "application/json");
        String cookie = prefs.getString("cookie", "");
        if (!cookie.isEmpty()) conn.setRequestProperty("Cookie", cookie);
        try {
            if (data != null) {
                conn.setRequestMethod("POST");
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                conn.setRequestProperty("Origin", origin);
                byte[] bytes = data.toString().getBytes(StandardCharsets.UTF_8);
                conn.setFixedLengthStreamingMode(bytes.length);
                try (OutputStream out = conn.getOutputStream()) { out.write(bytes); }
            }
            int status = conn.getResponseCode();
            String setCookie = conn.getHeaderField("Set-Cookie");
            if (setCookie != null) {
                String pair = setCookie.split(";", 2)[0];
                if (pair.matches("kebbos_customer=[a-f0-9]{64}"))
                    prefs.edit().putString("cookie", pair).commit();
            }
            InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
            if (stream == null) throw new Exception("POS returned HTTP " + status);
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            try (InputStream in = stream) {
                byte[] block = new byte[4096]; int n;
                while ((n = in.read(block)) != -1) {
                    if (buf.size() + n > 4 * 1024 * 1024) throw new Exception("POS response too large");
                    buf.write(block, 0, n);
                }
            }
            Object result = new JSONTokener(buf.toString("UTF-8")).nextValue();
            if (status < 200 || status >= 300) {
                String message = result instanceof JSONObject
                    ? ((JSONObject) result).optString("error", "POS request failed") : "POS request failed";
                throw new Exception(message + " (" + status + ")");
            }
            return result;
        } finally { conn.disconnect(); }
    }
}
