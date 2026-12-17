# Publishing pixelvid

## The first time

1. Push everything to GitHub:

   ```bash
   git push
   ```

2. Make an account at https://www.npmjs.com/signup and confirm your email address. npm shows your username on the package's page.
3. Turn on two-factor authentication in your npm account settings. npm asks for it when you publish.
4. Log in on this computer. This opens your browser:

   ```bash
   npm login
   ```

5. See exactly what would be uploaded, without uploading it. Expect only `dist`, `skills`, `package.json`, `README.md` and `LICENSE`:

   ```bash
   npm publish --dry-run
   ```

6. Publish. This runs the tests first, and it can't be fully undone: a version number can never be used again, and npm limits when a package can be removed.

   ```bash
   npm publish
   ```

   If npm says the name is too similar to another package, change `name` in `package.json` to `@your-npm-username/pixelvid` and run `npm publish --access public`. The imports in the README, example and tests then need the new name too.

7. Mark the release in git:

   ```bash
   git tag v0.1.0
   ```

   ```bash
   git push --tags
   ```

## Every time after that

Commit your changes, then raise the version. This also makes the commit and the tag:

```bash
npm version patch
```

Use `patch` for fixes and `minor` for new features. While the version starts with 0, also use `minor` for changes that break existing code. Then:

```bash
npm publish
```

```bash
git push --follow-tags
```

Pushing the tag starts the Benchmark workflow. It compares the new version with the one before it and opens a pull request that adds `bench/results/<version>.json`. Approve its waiting workflows on the pull request (GitHub asks for that on pull requests a workflow opens). It merges itself once CI passes, which adds the release to the history on the benchmark page.
