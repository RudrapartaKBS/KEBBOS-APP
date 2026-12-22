package com.kebbos.customer;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

/** Cart entries are keyed by item and selected options. Prices are always revalidated by the POS. */
final class OrderBag {
    static final class Line {
        final int id;
        final List<Integer> options;
        final String name;
        final int unitPrice;
        int qty;
        Line(int id, String name, int unitPrice, List<Integer> options, int qty) {
            this.id=id; this.name=name; this.unitPrice=unitPrice; this.options=new ArrayList<>(options);
            Collections.sort(this.options); this.qty=qty;
        }
        String key() { return id + ":" + options; }
        JSONObject json(boolean display) throws Exception {
            JSONObject o=new JSONObject().put("id",id).put("qty",qty).put("optionIds",new JSONArray(options));
            if (display) o.put("name",name).put("unitPrice",unitPrice);
            return o;
        }
    }
    final List<Line> lines=new ArrayList<>();
    String requestKey="";
    void changed() { requestKey=""; }
    void add(Line line) {
        for (Line existing: lines) if (existing.key().equals(line.key())) {
            existing.qty=Math.min(99,existing.qty+line.qty); changed(); return;
        }
        lines.add(line); changed();
    }
    void change(Line line, int delta) {
        line.qty=Math.min(99,line.qty+delta);
        if (line.qty<=0) lines.remove(line);
        changed();
    }
    long total() { long t=0; for(Line l:lines) t+=(long)l.unitPrice*l.qty; return t; }
    int count() { int n=0; for(Line l:lines) n+=l.qty; return n; }
    String key() { if(requestKey.isEmpty()) requestKey=UUID.randomUUID().toString(); return requestKey; }
    JSONArray json(boolean display) throws Exception {
        JSONArray a=new JSONArray(); for(Line l:lines) a.put(l.json(display)); return a;
    }
    void restore(JSONArray array, String key) throws Exception {
        lines.clear();
        for(int i=0;i<array.length();i++) {
            JSONObject o=array.getJSONObject(i); JSONArray opts=o.getJSONArray("optionIds");
            List<Integer> ids=new ArrayList<>();
            for(int j=0;j<opts.length();j++) ids.add(opts.getInt(j));
            lines.add(new Line(o.getInt("id"),o.getString("name"),o.getInt("unitPrice"),ids,o.getInt("qty")));
        }
        requestKey=key;
    }
    void clear() { lines.clear(); changed(); }
}
