# Submission checks

The baseline captures the working website at `4927c23`. The original tag `before-polish` points to the older commit that preceded the uncommitted changes. The final site check used `3efd51d` on `polish`. The handoff commit changes documentation only.

| Check | Observed result |
| --- | --- |
| Clean checkout | Cloned the local branch with Git using `--no-local`. Served its root with Python on port 8767 without installing packages. Home, Gallery, Freebies, About, Contact, Cart, the welcome screen and all five steps opened. |
| Links and loading | 1,152 checks, including case, internal fragments, module imports, styles, generated image and model paths. Zero missing references, unused site files or HTTP 404s. All eleven files above 1 MiB are active Gallery models. |
| Responsive layout | Chrome at 1440×900, 820×1180, 390×844 and 320×720. All 48 page and step checks passed with no horizontal overflow, duplicate IDs, missing alt attributes, missing field labels or missing landmarks. No console errors or warnings. |
| Visual comparison | Compared 36 screenshots against the three requested sizes. In the final working tree 34 were pixel identical. Look and Cart differed by one channel level across eleven pixels in total. A separate clean-clone capture had additional tablet rendering differences. Its dimensions and layout checks passed. Pixel identity across runs is not claimed. |
| Keyboard and touch | Chrome and Playwright WebKit passed menu open and close, occasion tabs, back to top, Gallery filtering, add, quantity, remove, three pastry choices and the claim dialog. Navigated all five builder steps and checked Undo and Redo. Clean-clone Chrome repeated both input modes. |
| Contact | Empty submission highlighted required fields. Incorrect email and phone were rejected. Valid test data produced a local copyable summary. The form explicitly states it sends and stores nothing. |
| Builder equivalence | The ten baseline design exports and price labels matched exactly, including from the clean clone. Cases cover round, square, tall, three and five tiers, each paid filling, textured finish, lettering, notes, flower, olive greenery and the blueberry Gallery cake. |
| Recovery and privacy | Chrome and WebKit passed Gallery part recolor, undo, redo, switch to custom, notes, save and reopen, public share, design sheet, editable download and import with `?dev=1`, cart reopening, foliage undo and the disabled WebGL fallback. Public links excluded the test note. |
| Layout tools | All 26 arrangement outcomes matched the baseline, including two rejected layouts. Applied a floral pattern through the controls and reversed it in one undo step. |
| Code review | All 98 JavaScript files use modules. No framework, UI library, build dependency, inline event handler or credential pattern was identified. The external style check found zero violations across 121 HTML, CSS and JavaScript files. |

## Repeat the checks

1. Serve the root using the command in the README. Visit each HTML filename directly and refresh. Open a Gallery design from its card. Change its color and switch to a custom cake.
2. At each size use Tab, Enter and arrow keys, and then tap controls. Check focus rings, text labels, headings, the price bar and reachability of Review. Complete the Contact steps above with fictitious data.
3. Make a one-tier round cake, then choose square. Expect ₱6,000 and ₱6,100 respectively with the baseline options. Type different text in Message and Notes. Open the public link in a fresh browser profile. Check that only Message travels with the link. Reopen the private file and cart item and check both fields.
4. For the exact case check, use the external verification folder beside the project. From the website root run

```sh
export P="../ccl-dev-archive/verification"
python3 "$P/scripts/assets.py" audit
```

The checker compares the spelling of every path with a directory inventory, even on a case-insensitive Mac. It reads `runtime-assets.json` captured from the running catalog and writes `audit-paths.json` outside the project. Refresh that inventory with the archived `flow.cjs` script if model choices change. The verification folder also holds baseline and final captures, exported designs, metrics and browser scripts. Those scripts use external Playwright, Chrome and pngjs. The website itself needs none of the test tooling.

## Scope of the results

These are local automated checks with browser viewport and touch emulation. Physical devices, screen readers, exhaustive testing of every option combination, third-party destinations and the production deployment remain unverified. Recheck direct links, fonts, model loading and form behavior on the live URL after approved deployment. Take desktop and mobile evidence for the course.
