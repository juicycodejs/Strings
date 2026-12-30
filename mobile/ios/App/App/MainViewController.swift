import UIKit

/// Holds the pages, and keeps them above the keyboard.
///
/// Left to itself, the web view stays full size and slides up when the keyboard
/// opens. That pushes the header off the screen, and Get help with it.
final class MainViewController: UIViewController {
    let pages = StringsViewController()
    private lazy var bottom = pages.view.bottomAnchor.constraint(equalTo: view.bottomAnchor)

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Night")
        addChild(pages)
        pages.view.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(pages.view)
        NSLayoutConstraint.activate([
            pages.view.topAnchor.constraint(equalTo: view.topAnchor),
            pages.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            pages.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            bottom,
        ])
        pages.didMove(toParent: self)

        for name in [
            UIResponder.keyboardWillShowNotification, UIResponder.keyboardWillHideNotification,
            UIResponder.keyboardWillChangeFrameNotification, UIResponder.keyboardDidChangeFrameNotification,
        ] {
            NotificationCenter.default.removeObserver(pages.view as Any, name: name, object: nil)
        }
        NotificationCenter.default.addObserver(self, selector: #selector(keyboardMoved), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
    }

    @objc private func keyboardMoved(_ note: Notification) {
        guard let screen = note.object as? UIScreen ?? view.window?.screen,
              let keyboard = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
        let top = screen.coordinateSpace.convert(keyboard, to: view).minY
        bottom.constant = keyboard.isEmpty ? 0 : -max(0, view.bounds.maxY - top)
        let time = note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? TimeInterval ?? 0.25
        UIView.animate(withDuration: time) { self.view.layoutIfNeeded() }
    }

    override var childForStatusBarStyle: UIViewController? { pages }
    override var childForStatusBarHidden: UIViewController? { pages }
}
