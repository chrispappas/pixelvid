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

5. See exactly what would be uploaded, without uploading it. Expect only `dist`, `skills`, `package.json`, `README.md`, `CHANGELOG.md` and `LICENSE`:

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

`main` only takes changes that have passed CI, so the new version goes through a pull request like everything else. The tag comes last, because merging makes a new commit.

1. Once the changes are merged, raise the version on a new branch, without a commit or a tag:

   ```bash
   git switch main && git pull --ff-only && git switch -c release
   ```

   ```bash
   npm version minor --no-git-tag-version
   ```

   Use `patch` for fixes and `minor` for new features. While the version starts with 0, also use `minor` for changes that break existing code.

   Then update `CHANGELOG.md`. Check that nothing merged since the last release is missing, and:
   - under `## [Unreleased]`, add a heading with the new version and today's date, such as `## [0.8.0] - 2027-01-15`, so that everything that was unreleased is now below it
   - at the bottom, add a link that compares the new version with the one before, and make `[Unreleased]` compare from the new version

2. Commit it and open a pull request, then merge that once CI passes:

   ```bash
   git commit -am "Release $(node -p "require('./package.json').version")" && git push -u origin release
   ```

   ```bash
   gh pr create --fill
   ```

3. Publish from the merged `main`. This runs the tests first:

   ```bash
   git switch main && git pull --ff-only
   ```

   ```bash
   npm publish
   ```

4. Tag what you published, and push only the tag:

   ```bash
   version="v$(node -p "require('./package.json').version")" && git tag -a "$version" -m "$version" && git push origin "$version"
   ```

5. Delete the branch, so its name is free for the next release. GitHub may have deleted its copy already:

   ```bash
   git branch -D release
   ```

Pushing the tag starts the Benchmark workflow. It compares the new version with the one before it and opens a pull request that adds `bench/results/<version>.json`. Approve its waiting workflows on the pull request (GitHub asks for that on pull requests a workflow opens). It merges itself once CI passes, and CI then starts the deploy that adds the release to the history on the benchmark page.
