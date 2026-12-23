package com.kebbos.customer;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.BitmapFactory;
import java.io.InputStream;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.*;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.NumberFormat;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final int GREEN=0xff00643b, INK=0xff171b19, MUTED=0xff626b66,
        WHITE=Color.WHITE, LINE=0xffe4e8e5, PALE=0xfff1f5f2;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private final OrderBag bag=new OrderBag();
    private PosClient api;
    private SharedPreferences prefs;
    private LinearLayout root, header, body, nav;
    private ScrollView scroll;
    private JSONArray menu=new JSONArray(), stores=new JSONArray(), orders=new JSONArray(), popular=new JSONArray();
    private String screen="Menu", category="All", query="", store="hoppers-crossing";
    private boolean loading=true, submitting=false, ready=false, destroyed=false;
    private String error="";
    private final NumberFormat currency=NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-AU"));

    private int dp(float n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private String money(long cents){return currency.format(cents/100.0);}
    private GradientDrawable shape(int color,float radius,int border){
        GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));
        if(border!=0)d.setStroke(dp(1),border);return d;
    }
    private LinearLayout column(){LinearLayout v=new LinearLayout(this);v.setOrientation(LinearLayout.VERTICAL);return v;}
    private LinearLayout row(){LinearLayout v=new LinearLayout(this);v.setGravity(Gravity.CENTER_VERTICAL);return v;}
    private TextView label(String text,int size,int color,boolean bold){
        TextView v=new TextView(this);v.setText(text);v.setTextSize(size);v.setTextColor(color);
        if(bold)v.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));return v;
    }
    private void pad(View v,int x,int y){v.setPadding(dp(x),dp(y),dp(x),dp(y));}
    private void gap(LinearLayout v,int h){v.addView(new View(this),new LinearLayout.LayoutParams(1,dp(h)));}
    private void line(LinearLayout v){View l=new View(this);l.setBackgroundColor(LINE);v.addView(l,-1,dp(1));}
    private TextView action(String title, Runnable fn, boolean primary){
        TextView v=label(title,15,primary?WHITE:GREEN,true);v.setGravity(Gravity.CENTER);pad(v,14,11);
        v.setBackground(shape(primary?GREEN:WHITE,12,primary?0:LINE));v.setOnClickListener(w->fn.run());return v;
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().setStatusBarColor(WHITE);getWindow().setNavigationBarColor(WHITE);
        int flags=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if(Build.VERSION.SDK_INT>=26)flags|=View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(flags);
        prefs=getSharedPreferences("customer_state",MODE_PRIVATE);
        store=prefs.getString("store",store);
        try{String saved=prefs.getString("bag","[]");bag.restore(new JSONArray(saved),prefs.getString("key",""));}
        catch(Exception ignored){bag.clear();}
        root=column();root.setBackgroundColor(WHITE);
        root.setOnApplyWindowInsetsListener((v,insets)->{
            if(Build.VERSION.SDK_INT>=30){
                android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);
            }else v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        header=column();root.addView(header,-1,-2);
        scroll=new ScrollView(this);scroll.setFillViewport(true);root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        body=column();pad(body,16,12);scroll.addView(body);
        nav=column();nav.setBackgroundColor(WHITE);root.addView(nav,-1,-2);
        setContentView(root);
        try{api=new PosClient(this,BuildConfig.CUSTOMER_URL);render();load();}
        catch(Exception e){loading=false;error="This build has no configured POS address.";render();}
    }
    private void persist(){
        try{prefs.edit().putString("bag",bag.json(true).toString()).putString("key",bag.requestKey)
            .putString("store",store).apply();}catch(Exception ignored){}
    }
    private void ui(Runnable r){runOnUiThread(()->{if(!destroyed&&!isFinishing())r.run();});}
    private String message(Exception e){return e.getMessage()==null?"Unable to connect to the POS. Check your internet connection.":e.getMessage();}
    private void load(){
        loading=true;error="";render();
        io.execute(()->{
            try{
                JSONObject data=(JSONObject)api.get("/menu");
                api.post("/session",new JSONObject());
                JSONArray history=(JSONArray)api.get("/orders");
                ui(()->{
                    menu=data.optJSONArray("menu");stores=data.optJSONArray("stores");orders=history;
                    if(menu==null)menu=new JSONArray();if(stores==null)stores=new JSONArray();
                    boolean open=false;
                    for(int i=0;i<stores.length();i++){JSONObject s=stores.optJSONObject(i);if(s!=null&&store.equals(s.optString("id"))&&"open".equals(s.optString("status")))open=true;}
                    if(!open){store="";for(int i=0;i<stores.length();i++){JSONObject s=stores.optJSONObject(i);if(s!=null&&"open".equals(s.optString("status"))){store=s.optString("id");break;}}bag.changed();}
                    loading=false;ready=true;persist();render();loadPopular();
                });
            }catch(Exception e){ui(()->{loading=false;ready=false;error=message(e);render();});}
        });
    }
    private void loadPopular(){
        if(!ready||store.isEmpty())return;
        String selected=store;
        io.execute(()->{try{JSONArray p=(JSONArray)api.get("/popular?store="+java.net.URLEncoder.encode(selected,"UTF-8"));
            ui(()->{if(selected.equals(store)){popular=p;if(screen.equals("Menu")&&query.isEmpty())renderMenuList();}});
        }catch(Exception ignored){}});
    }
    private JSONObject item(int id){
        for(int i=0;i<menu.length();i++){JSONObject o=menu.optJSONObject(i);if(o!=null&&o.optInt("id")==id)return o;}return null;
    }
    private JSONObject currentStore(){
        for(int i=0;i<stores.length();i++){JSONObject s=stores.optJSONObject(i);if(s!=null&&store.equals(s.optString("id")))return s;}return null;
    }
    private void switchScreen(String s){
        if(submitting)return;screen=s;query="";scroll.scrollTo(0,0);render();
        if(s.equals("Orders")&&ready)refreshOrders();
    }
    private void render(){
        header.removeAllViews();body.removeAllViews();nav.removeAllViews();
        pad(header,16,10);
        LinearLayout top=row();ImageView brand=photo("logo.png",false);
        brand.setContentDescription("Kebbo’s");brand.setScaleType(ImageView.ScaleType.FIT_START);
        top.addView(brand,new LinearLayout.LayoutParams(0,dp(36),1));
        top.addView(label("STAGING",11,MUTED,true));header.addView(top,-1,-2);gap(header,8);
        JSONObject s=currentStore();
        TextView location=action(s==null?"Choose a store":"Pickup · "+s.optString("name")+"  ▾",this::chooseStore,false);
        location.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);header.addView(location,-1,-2);
        line(header);
        if(loading){body.addView(new ProgressBar(this));gap(body,12);body.addView(label("Connecting to Kebbo’s POS…",15,MUTED,false));}
        else if(!ready){body.addView(label("Unable to connect",22,INK,true));gap(body,8);body.addView(label(error,15,MUTED,false));gap(body,12);body.addView(action("Try again",this::load,true));}
        else if(screen.equals("Menu"))renderMenu();
        else if(screen.equals("Bag"))renderBag();
        else renderOrders();
        line(nav);LinearLayout tabs=row();pad(tabs,4,4);
        for(String name:new String[]{"Menu","Bag","Orders"}){
            String text=name.equals("Bag")?"Bag ("+bag.count()+")":name;
            TextView t=label(text,15,screen.equals(name)?GREEN:MUTED,screen.equals(name));
            t.setGravity(Gravity.CENTER);pad(t,4,15);t.setBackground(shape(screen.equals(name)?PALE:WHITE,12,0));
            t.setOnClickListener(v->switchScreen(name));tabs.addView(t,new LinearLayout.LayoutParams(0,-2,1));
        }
        nav.addView(tabs,-1,-2);
    }
    private void chooseStore(){
        if(stores.length()==0||submitting)return;
        String[] names=new String[stores.length()];
        for(int i=0;i<names.length;i++){JSONObject s=stores.optJSONObject(i);names[i]=s.optString("name")+" · "+("open".equals(s.optString("status"))?s.optString("address"):"Coming soon");}
        new AlertDialog.Builder(this).setTitle("Pickup location").setItems(names,(d,n)->{
            JSONObject s=stores.optJSONObject(n);
            if(!"open".equals(s.optString("status"))){Toast.makeText(this,"Coming soon",Toast.LENGTH_SHORT).show();return;}
            store=s.optString("id");bag.changed();popular=new JSONArray();persist();render();loadPopular();
        }).setNegativeButton("Close",null).show();
    }
    private void renderMenu(){
        LinearLayout heading=row();heading.addView(label("Menu",26,INK,true),new LinearLayout.LayoutParams(0,-2,1));
        heading.addView(action("Refresh",this::load,false));body.addView(heading);gap(body,10);
        EditText search=new EditText(this);search.setSingleLine(true);search.setHint("Search the menu");
        search.setTextSize(16);search.setTextColor(INK);search.setHintTextColor(MUTED);
        search.setBackground(shape(PALE,12,0));pad(search,14,10);search.setText(query);
        body.addView(search,-1,-2);gap(body,10);
        HorizontalScrollView strip=new HorizontalScrollView(this);strip.setHorizontalScrollBarEnabled(false);
        LinearLayout cats=row();Set<String> names=new LinkedHashSet<>();names.add("All");
        for(int i=0;i<menu.length();i++)names.add(menu.optJSONObject(i).optString("category"));
        for(String cat:names){
            TextView chip=label(cat,14,category.equals(cat)?WHITE:INK,category.equals(cat));pad(chip,12,9);
            chip.setBackground(shape(category.equals(cat)?GREEN:PALE,18,0));
            LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-2,-2);p.rightMargin=dp(7);cats.addView(chip,p);
            chip.setOnClickListener(v->{category=cat;render();});
        }
        strip.addView(cats);body.addView(strip,-1,-2);gap(body,12);
        list=column();body.addView(list,-1,-2);renderMenuList();
        search.addTextChangedListener(new TextWatcher(){
            public void beforeTextChanged(CharSequence s,int st,int c,int a){}
            public void onTextChanged(CharSequence s,int st,int before,int count){query=s.toString();renderMenuList();}
            public void afterTextChanged(Editable e){}
        });
    }
    private LinearLayout list;
    private String slug(String name){
        return name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+","-").replaceAll("^-|-$","");
    }
    private static final Set<String> PHOTO_NAMES=new HashSet<>(Arrays.asList("small-bowl", "chicken-kebab", "lamb-kebab", "mix-kebab", "tandoori-paneer-kebab", "falafel-kebab", "breakfast-muffin", "coffee", "cappuccino", "latte", "flat-white", "long-black", "mocha", "chai-latte", "iced-latte", "iced-long-black", "iced-mocha", "coca-cola-classic", "coca-cola-zero-sugar", "sprite", "fanta-orange", "red-bull-energy-drink", "still-water"));
    private final android.util.LruCache<String,android.graphics.Bitmap> photoCache=new android.util.LruCache<String,android.graphics.Bitmap>(16){
        @Override protected int sizeOf(String key,android.graphics.Bitmap value){return 1;}
    };
    private ImageView photo(String file,boolean crop){
        ImageView image=new ImageView(this);
        image.setScaleType(crop?ImageView.ScaleType.CENTER_CROP:ImageView.ScaleType.FIT_CENTER);
        image.setBackground(shape(file.equals("logo.png")?Color.TRANSPARENT:0xfff2f3f2,12,0));image.setClipToOutline(true);
        try{
            android.graphics.Bitmap bitmap=photoCache.get(file);
            if(bitmap==null)try(InputStream in=getAssets().open(file)){
                bitmap=BitmapFactory.decodeStream(in);if(bitmap!=null)photoCache.put(file,bitmap);
            }
            if(bitmap!=null)image.setImageBitmap(bitmap);

        }catch(Exception ignored){}
        return image;
    }
    private void renderMenuList(){
        if(list==null||!screen.equals("Menu"))return;
        list.removeAllViews();int count=0;
        if(category.equals("All")&&query.isEmpty()&&popular.length()>0){
            list.addView(label("Popular at this store",20,INK,true));gap(list,10);
            List<JSONObject> picks=new ArrayList<>();
            for(int i=0;i<Math.min(4,popular.length());i++){
                JSONObject p=popular.optJSONObject(i);if(p!=null){JSONObject it=item(p.optInt("id"));if(it!=null)picks.add(it);}
            }
            addGrid(list,picks);gap(list,12);
        }
        Map<String,List<JSONObject>> groups=new LinkedHashMap<>();
        for(int i=0;i<menu.length();i++){
            JSONObject it=menu.optJSONObject(i);if(it==null)continue;
            String cat=it.optString("category"),name=it.optString("name");
            if(!category.equals("All")&&!cat.equals(category))continue;
            if(!(name+" "+cat).toLowerCase(Locale.ROOT).contains(query.trim().toLowerCase(Locale.ROOT)))continue;
            groups.computeIfAbsent(cat,k->new ArrayList<>()).add(it);count++;
        }
        for(Map.Entry<String,List<JSONObject>> group:groups.entrySet()){
            list.addView(label(group.getKey(),20,INK,true));gap(list,10);
            addGrid(list,group.getValue());gap(list,12);
        }
        if(count==0)list.addView(label("No matching items.",15,MUTED,false));
    }
    private void addGrid(LinearLayout parent,List<JSONObject> items){
        for(int i=0;i<items.size();i+=2){
            LinearLayout row=row();row.setGravity(Gravity.TOP);
            for(int j=0;j<2;j++){
                LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,-2,1);
                if(j==0)p.rightMargin=dp(8);
                if(i+j<items.size())row.addView(productTile(items.get(i+j)),p);
                else row.addView(new View(this),p);
            }
            parent.addView(row,-1,-2);gap(parent,16);
        }
    }
    private View productTile(JSONObject item){
        LinearLayout tile=column();
        int width=(getResources().getDisplayMetrics().widthPixels-dp(40))/2;
        FrameLayout frame=new FrameLayout(this);
        ImageView image=photo("menu/"+slug(item.optString("name"))+".jpg",true);
        image.setContentDescription(null);frame.addView(image,-1,-1);
        if(!PHOTO_NAMES.contains(slug(item.optString("name")))){
            TextView unavailable=label("Photo unavailable",13,MUTED,false);
            unavailable.setGravity(Gravity.CENTER);frame.addView(unavailable,-1,-1);
        }
        TextView plus=label("+",23,GREEN,false);plus.setGravity(Gravity.CENTER);
        plus.setBackground(shape(WHITE,22,LINE));plus.setContentDescription("Customise "+item.optString("name"));
        FrameLayout.LayoutParams pp=new FrameLayout.LayoutParams(dp(38),dp(38),Gravity.END|Gravity.BOTTOM);
        pp.setMargins(0,0,dp(7),dp(7));frame.addView(plus,pp);
        tile.addView(frame,-1,Math.max(dp(90),width));gap(tile,6);
        tile.addView(label(item.optString("name"),16,INK,true));gap(tile,2);
        tile.addView(label(money(item.optInt("price")),15,MUTED,false));
        tile.setOnClickListener(v->customise(item));plus.setOnClickListener(v->customise(item));
        return tile;
    }
    private void customise(JSONObject item){
        if(submitting)return;
        LinearLayout pane=column();pad(pane,16,10);
        if(PHOTO_NAMES.contains(slug(item.optString("name")))){pane.addView(photo("menu/"+slug(item.optString("name"))+".jpg",true),-1,dp(180));gap(pane,10);}
        JSONArray opts=item.optJSONArray("options");Map<String,List<JSONObject>> groups=new LinkedHashMap<>();
        if(opts!=null)for(int i=0;i<opts.length();i++){
            JSONObject o=opts.optJSONObject(i);if(o!=null)groups.computeIfAbsent(o.optString("group_name",""),k->new ArrayList<>()).add(o);
        }
        Map<Integer,CheckBox> checks=new LinkedHashMap<>();int[] qty={1};
        TextView price=label(money(item.optInt("price")),18,GREEN,true);pane.addView(price);gap(pane,8);
        for(Map.Entry<String,List<JSONObject>> group:groups.entrySet()){
            String name=group.getKey();pane.addView(label(name.isEmpty()?"Extras":name,17,INK,true));
            boolean multiple=name.isEmpty()||name.equalsIgnoreCase("sauce")||name.equalsIgnoreCase("sauces");
            List<CheckBox> groupChecks=new ArrayList<>();
            for(JSONObject o:group.getValue()){
                CheckBox cb=new CheckBox(this);cb.setText(o.optString("name")+(o.optInt("price")>0?"  +"+money(o.optInt("price")):""));
                cb.setTextColor(INK);checks.put(o.optInt("id"),cb);groupChecks.add(cb);
                cb.setOnClickListener(v->{if(!multiple&&cb.isChecked())for(CheckBox other:groupChecks)if(other!=cb)other.setChecked(false);
                    long total=item.optInt("price");for(int j=0;j<opts.length();j++){JSONObject x=opts.optJSONObject(j);CheckBox c=checks.get(x.optInt("id"));if(c!=null&&c.isChecked())total+=x.optInt("price");}price.setText(money(total));});
                pane.addView(cb,-1,-2);
            }gap(pane,8);
        }
        LinearLayout counter=row();TextView n=label("1",18,INK,true);n.setGravity(Gravity.CENTER);
        counter.addView(action("−",()->{qty[0]=Math.max(1,qty[0]-1);n.setText(""+qty[0]);},false));
        counter.addView(n,dp(48),-2);
        counter.addView(action("+",()->{qty[0]=Math.min(99,qty[0]+1);n.setText(""+qty[0]);},false));pane.addView(counter);
        ScrollView sv=new ScrollView(this);sv.addView(pane);
        new AlertDialog.Builder(this).setTitle(item.optString("name")).setView(sv)
            .setNegativeButton("Cancel",null).setPositiveButton("Add to bag",(d,w)->{
                List<Integer> ids=new ArrayList<>();int total=item.optInt("price");
                if(opts!=null)for(int i=0;i<opts.length();i++){JSONObject o=opts.optJSONObject(i);CheckBox c=checks.get(o.optInt("id"));
                    if(c!=null&&c.isChecked()){ids.add(o.optInt("id"));total+=o.optInt("price");}}
                bag.add(new OrderBag.Line(item.optInt("id"),item.optString("name"),total,ids,qty[0]));persist();render();
                Toast.makeText(this,"Added to bag",Toast.LENGTH_SHORT).show();
            }).show();
    }
    private void renderBag(){
        body.addView(label("Your bag",25,INK,true));gap(body,12);
        if(bag.lines.isEmpty()){body.addView(label("Your bag is empty.",16,MUTED,false));gap(body,12);
            body.addView(action("Browse menu",()->switchScreen("Menu"),true));return;}
        for(OrderBag.Line l:new ArrayList<>(bag.lines)){
            LinearLayout r=row();pad(r,0,10);LinearLayout copy=column();
            copy.addView(label(l.name,16,INK,true));
            JSONObject product=item(l.id);JSONArray choices=product==null?null:product.optJSONArray("options");
            if(choices!=null){List<String> names=new ArrayList<>();for(int j=0;j<choices.length();j++){
                JSONObject opt=choices.optJSONObject(j);if(opt!=null&&l.options.contains(opt.optInt("id")))names.add(opt.optString("name"));}
                if(!names.isEmpty())copy.addView(label(android.text.TextUtils.join(", ",names),13,MUTED,false));}
            copy.addView(label(money((long)l.unitPrice*l.qty),14,MUTED,false));
            r.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
            r.addView(action("−",()->{if(!submitting){bag.change(l,-1);persist();render();}},false));
            TextView n=label(""+l.qty,16,INK,true);n.setGravity(Gravity.CENTER);r.addView(n,dp(36),-2);
            r.addView(action("+",()->{if(!submitting){bag.change(l,1);persist();render();}},false));body.addView(r);line(body);
        }
        gap(body,14);body.addView(label("Total  "+money(bag.total()),21,INK,true));gap(body,12);
        TextView submit=action(submitting?"Sending…":"Send staging pickup order",this::confirmOrder,true);
        body.addView(submit,-1,-2);gap(body,8);
        body.addView(label("This sends a test order to the staging POS. No card payment is collected.",13,MUTED,false));
        if(!error.isEmpty()){gap(body,8);body.addView(label(error,14,0xffa32626,false));}
    }
    private void confirmOrder(){
        if(submitting||bag.lines.isEmpty()||store.isEmpty())return;
        new AlertDialog.Builder(this).setTitle("Confirm test order").setMessage("Send this pickup order to the staging POS?")
            .setNegativeButton("Cancel",null).setPositiveButton("Send",(d,w)->sendOrder()).show();
    }
    private void sendOrder(){
        if(submitting)return;
        try{
            JSONObject payload=new JSONObject().put("storeId",store).put("requestKey",bag.key()).put("lines",bag.json(false));
            persist();submitting=true;error="";render();
            io.execute(()->{try{
                JSONObject result=(JSONObject)api.post("/orders",payload);
                ui(()->{submitting=false;bag.clear();persist();screen="Orders";error="";render();
                    Toast.makeText(this,"Order "+result.optString("number")+" sent",Toast.LENGTH_LONG).show();refreshOrders();});
            }catch(Exception e){ui(()->{submitting=false;error=message(e)+" — retry uses the same order reference.";render();});}});
        }catch(Exception e){submitting=false;error=message(e);render();}
    }
    private void refreshOrders(){
        io.execute(()->{try{JSONArray data=(JSONArray)api.get("/orders");ui(()->{orders=data;if(screen.equals("Orders"))render();});}
            catch(Exception e){ui(()->{error=message(e);if(screen.equals("Orders"))render();});}});
    }
    private void renderOrders(){
        body.addView(label("Order history",25,INK,true));gap(body,8);
        body.addView(action("Refresh orders",this::refreshOrders,false));gap(body,12);
        if(!error.isEmpty()){body.addView(label(error,14,MUTED,false));gap(body,8);}
        if(orders.length()==0)body.addView(label("Your staging orders will appear here.",15,MUTED,false));
        for(int i=0;i<orders.length();i++){
            JSONObject o=orders.optJSONObject(i);if(o==null)continue;
            LinearLayout card=column();pad(card,14,12);card.setBackground(shape(WHITE,14,LINE));
            card.addView(label("KB-"+o.optInt("id"),18,INK,true));card.addView(label(o.optString("created_at"),13,MUTED,false));
            JSONArray lines=o.optJSONArray("lines");if(lines!=null)for(int j=0;j<lines.length();j++){
                JSONObject l=lines.optJSONObject(j);if(l!=null)card.addView(label(l.optInt("qty")+" × "+l.optString("name")+" · "+l.optString("state"),15,INK,false));
            }
            body.addView(card,-1,-2);gap(body,9);
        }
    }
    @Override public void onBackPressed(){if(!screen.equals("Menu"))switchScreen("Menu");else super.onBackPressed();}
    @Override protected void onDestroy(){destroyed=true;io.shutdownNow();super.onDestroy();}
}
