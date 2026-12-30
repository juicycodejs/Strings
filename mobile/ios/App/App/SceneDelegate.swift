import UIKit

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private(set) var cover: UIView?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = StringsViewController()
        window.backgroundColor = UIColor(named: "Night")
        window.makeKeyAndVisible()
        self.window = window
    }

    /// iOS takes a picture of the app for the app switcher as soon as it stops
    /// being the one in use. By then, all there is to see is this.
    func sceneWillResignActive(_ scene: UIScene) {
        guard cover == nil, let window else { return }
        let cover = UIView(frame: window.bounds)
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        cover.backgroundColor = UIColor(named: "Night")
        cover.accessibilityIdentifier = "cover"
        let thread = UIImageView(image: UIImage(named: "Thread"))
        thread.center = CGPoint(x: cover.bounds.midX, y: cover.bounds.midY)
        thread.autoresizingMask = [.flexibleTopMargin, .flexibleBottomMargin, .flexibleLeftMargin, .flexibleRightMargin]
        cover.addSubview(thread)
        window.addSubview(cover)
        self.cover = cover
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        cover?.removeFromSuperview()
        cover = nil
    }
}
