# Packaging

Shared defaults for the [rules_pkg](https://bazelbuild.github.io/rules_pkg/latest.html) rules, under
their upstream names.

- `pkg_tar` builds a tar archive, compressed with gzip by default, such as a layer for `oci_image`.

<!-- Generated with Stardoc: http://skydoc.bazel.build -->

<a id="pkg_tar"></a>

## pkg_tar

```starlark
load("//tools/bazel:pkg.bzl", "pkg_tar")

pkg_tar(name, **kwargs)
```

Build a tar archive with [pkg_tar](https://bazelbuild.github.io/rules_pkg/latest.html#pkg_tar).

Defaults to a `tar.gz` archive; override `extension` for another format.


**PARAMETERS**


| Name  | Description | Default Value |
| :------------- | :------------- | :------------- |
| <a id="pkg_tar-name"></a>name |  Target name.   |  none |
| <a id="pkg_tar-kwargs"></a>kwargs |  Additional attributes passed to the underlying rule.   |  none |


