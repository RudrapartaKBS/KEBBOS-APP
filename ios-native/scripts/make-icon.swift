import AppKit
import CoreGraphics

// Flatten the approved Kebbo’s icon into an opaque App Store PNG.
guard CommandLine.arguments.count == 2,
      let source = NSImage(contentsOfFile: "ios-native/BrandIcon.png"),
      let image = source.cgImage(forProposedRect: nil, context: nil, hints: nil),
      let ctx = CGContext(data: nil, width: 1024, height: 1024, bitsPerComponent: 8,
                          bytesPerRow: 4096, space: CGColorSpaceCreateDeviceRGB(),
                          bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else {
    fatalError("Could not load the Kebbo’s brand icon")
}
ctx.interpolationQuality = .high
ctx.draw(image, in: CGRect(x: 0, y: 0, width: 1024, height: 1024))
guard let output = ctx.makeImage(),
      let png = NSBitmapImageRep(cgImage: output).representation(using: .png, properties: [:]) else {
    fatalError("Could not encode icon")
}
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
