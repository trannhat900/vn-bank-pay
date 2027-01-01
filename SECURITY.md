# Security policy

## Supported versions

The latest published version of `vn-bank-pay` receives security fixes.

## Reporting a vulnerability

Please **do not** open a public issue for a security problem.

Use GitHub's private reporting instead: open the **Security** tab of this repository and choose **Report a vulnerability**. Include what you found, how to reproduce it, and which version you used.

You can expect an acknowledgement within 7 days. Once a fix is released, the report can be made public with credit to you if you wish.

## Scope

This library runs inside your own server and makes no network requests. Reports are most useful about:

- webhook signature checks that accept a forged or replayed request,
- VietQR payloads that parse as valid while being malformed,
- order matching that confirms the wrong order or an underpaid one.

Your SePay account, bank account and keys are outside this project: please report problems with those services to their providers.
