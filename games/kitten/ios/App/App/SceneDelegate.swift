import UIKit
import Capacitor
import WebKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = GameViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)

        // The tap on a reminder that started the game comes here: Capacitor listens for it too late.
        if let response = connectionOptions.notificationResponse {
            (window?.rootViewController as? GameViewController)?.bridge?.notificationRouter.localNotificationHandler?.didReceive(response: response)
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// Full-screen game view: no scrolling, and system gestures at the edges wait for a second swipe.
class GameViewController: CAPBridgeViewController {
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { [.top, .bottom] }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView?.scrollView.isScrollEnabled = false
        webView?.scrollView.bounces = false
        setNeedsUpdateOfScreenEdgesDeferringSystemGestures()
    }

    /// Plugins from the app's own code (not from npm), registered by hand.
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SystemInfoPlugin())
        // The web view reports only the phone's first language; iOS knows which of the game's languages fits best
        // (the whole list of preferred languages and the per-app language in Settings). Read by src/locales/index.ts.
        let languages = Bundle.main.preferredLocalizations.map { "\"\($0)\"" }.joined(separator: ",")
        let script = WKUserScript(source: "window.appLanguages = [\(languages)];", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        webView?.configuration.userContentController.addUserScript(script)
    }
}

/// System version for the anonymous statistics ("iPadOS 18.1": an iPad's web view reports itself as a Mac).
/// JS part: `systemInfo` in @appslab/core.
@objc(SystemInfoPlugin)
public class SystemInfoPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SystemInfoPlugin"
    public let jsName = "SystemInfo"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
    ]

    @objc func get(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let device = UIDevice.current
            let name = device.userInterfaceIdiom == .pad ? "iPadOS" : "iOS"
            let version = device.systemVersion.split(separator: ".").prefix(2).joined(separator: ".")
            call.resolve(["os": "\(name) \(version)", "testLab": false])
        }
    }
}
