# Packaging

Shared defaults for the [rules_pkg](https://bazelbuild.github.io/rules_pkg/latest.html) rules, under
their upstream names.

- `pkg_files` builds no archive. It picks files and sets their paths inside one, for `pkg_tar` or
  `pkg_zip` to pack.
- `pkg_tar` builds a tar archive, compressed with gzip by default, such as a layer for `oci_image`.
- `pkg_zip` builds a zip archive, such as a `.mcpb` Claude Desktop extension.

<!-- Generated with Stardoc: http://skydoc.bazel.build -->

<a id="pkg_files"></a>

## pkg_files

```starlark
load("//tools/bazel:pkg.bzl", "pkg_files")

pkg_files(name, **kwargs)
```

Set the paths of files inside an archive with [pkg_files](https://bazelbuild.github.io/rules_pkg/latest.html#pkg_files).

Pass the target to the `srcs` of `pkg_tar` or `pkg_zip`.


**PARAMETERS**


| Name  | Description | Default Value |
| :------------- | :------------- | :------------- |
| <a id="pkg_files-name"></a>name |  Target name.   |  none |
| <a id="pkg_files-kwargs"></a>kwargs |  Additional attributes passed to the underlying rule.   |  none |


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


<a id="pkg_zip"></a>

## pkg_zip

```starlark
load("//tools/bazel:pkg.bzl", "pkg_zip")

pkg_zip(name, **kwargs)
```

Build a zip archive with [pkg_zip](https://bazelbuild.github.io/rules_pkg/latest.html#pkg_zip).

**PARAMETERS**


| Name  | Description | Default Value |
| :------------- | :------------- | :------------- |
| <a id="pkg_zip-name"></a>name |  Target name.   |  none |
| <a id="pkg_zip-kwargs"></a>kwargs |  Additional attributes passed to the underlying rule.   |  none |


