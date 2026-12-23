import AppKit
import CoreGraphics

let size = 1024
let space = CGColorSpaceCreateDeviceRGB()
let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8,
    bytesPerRow: size * 4, space: space,
    bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
ctx.setFillColor(CGColor(red: 0, green: 0.39, blue: 0.23, alpha: 1))
ctx.fill(CGRect(x: 0, y: 0, width: size, height: size))
let ns = NSGraphicsContext(cgContext: ctx, flipped: false)
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = ns
let text = NSAttributedString(string: "K", attributes: [
    .font: NSFont.systemFont(ofSize: 680, weight: .heavy),
    .foregroundColor: NSColor.white
])
let bounds = text.size()
text.draw(at: NSPoint(x: (1024-bounds.width)/2, y: (1024-bounds.height)/2))
NSGraphicsContext.restoreGraphicsState()
let image = ctx.makeImage()!
let png = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])!
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
