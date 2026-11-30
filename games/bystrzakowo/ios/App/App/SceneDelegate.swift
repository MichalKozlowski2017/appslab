import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = GameViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// The bridge with the plugins from the app's own code (not from npm), registered by hand.
class GameViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SystemInfoPlugin())
    }
}

/// System version for the anonymous statistics ("iPadOS 18.1": an iPad's web view reports itself as a Mac).
/// JS part: `systemInfo` in @funfactory/core.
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
