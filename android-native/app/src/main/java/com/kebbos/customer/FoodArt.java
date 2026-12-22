package com.kebbos.customer;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.View;
import java.util.Locale;

/** Small category illustrations, drawn locally at any screen density. */
final class FoodArt extends View {
    private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final String category;
    FoodArt(Context context,String category){super(context);this.category=category.toLowerCase(Locale.ROOT);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
    private void color(int c){p.setColor(c);p.setStyle(Paint.Style.FILL);}
    private void oval(Canvas c,float x,float y,float rx,float ry,int col){color(col);c.drawOval(x-rx,y-ry,x+rx,y+ry,p);}
    private void rect(Canvas c,float l,float t,float r,float b,float rad,int col){color(col);c.drawRoundRect(l,t,r,b,rad,rad,p);}
    private void line(Canvas c,float x,float y,float xx,float yy,int col,float width){color(col);p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeWidth(width);c.drawLine(x,y,xx,yy,p);}
    @Override protected void onDraw(Canvas c){
        super.onDraw(c);float scale=Math.min(getWidth(),getHeight())/64f;
        c.save();c.translate((getWidth()-64*scale)/2,(getHeight()-64*scale)/2);c.scale(scale,scale);
        oval(c,32,32,31,30,0xffedf2ee);oval(c,32,51,22,4,0xffd5dfd7);
        int bread=0xffd99b4d, light=0xfff2c980, meat=0xff985231, green=0xff408347, red=0xffcb513b;
        if(category.contains("drink")||category.contains("coffee")){
            if(category.contains("cold")){
                rect(c,21,18,43,49,4,0xffbf7047);rect(c,19,16,45,20,3,0xfff6e7cd);
                line(c,35,17,39,8,green,3);rect(c,24,30,40,37,2,0xfff0d9a8);
            }else{
                rect(c,19,20,45,48,6,0xffe2bd83);oval(c,32,20,13,4,0xff805137);
                oval(c,32,20,8,2,0xfff7dfac);rect(c,20,32,44,39,2,green);
            }
        }else if(category.contains("bowl")){
            oval(c,32,30,23,10,light);rect(c,12,30,52,43,8,bread);oval(c,32,30,20,8,green);
            for(int i=0;i<8;i++){float x=19+(i%4)*8,y=27+(i/4)*6;oval(c,x,y,3,2,i%3==0?red:light);}
        }else if(category.contains("breakfast")||category.contains("meal")){
            rect(c,12,32,52,41,5,bread);rect(c,13,28,51,34,3,green);
            rect(c,14,25,50,30,3,0xfff2c344);oval(c,32,23,20,8,light);
        }else if(category.contains("side")){
            for(int i=0;i<7;i++){float x=18+i*4;line(c,x,42,x-3,18+(i%3)*3,bread,4);}
            rect(c,17,34,47,48,5,red);
        }else if(category.contains("dessert")){
            rect(c,13,25,51,45,4,meat);rect(c,13,25,51,31,3,0xff70402d);
            for(int i=0;i<5;i++)oval(c,19+i*7,27+(i%2)*2,2,1,light);
        }else{
            c.save();c.rotate(-24,32,32);
            rect(c,11,21,53,43,10,bread);rect(c,12,21,52,33,8,light);
            oval(c,32,26,17,6,green);
            for(int i=0;i<7;i++)oval(c,18+i*5,25+(i%2)*3,3,2,i%3==0?red:meat);
            rect(c,13,33,51,42,6,light);c.restore();
        }
        c.restore();
    }
}
