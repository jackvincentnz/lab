# Files

Shared rules that copy, arrange and fill in files.

<!-- Generated with Stardoc: http://skydoc.bazel.build -->

<a id="copy_to_directory"></a>

## copy_to_directory

```starlark
load("//tools/bazel:files.bzl", "copy_to_directory")

copy_to_directory(name, **kwargs)
```

Copy files into one output directory with [copy_to_directory](https://github.com/bazel-contrib/bazel-lib/blob/main/docs/copy_to_directory.md).

**PARAMETERS**


| Name  | Description | Default Value |
| :------------- | :------------- | :------------- |
| <a id="copy_to_directory-name"></a>name |  Target name.   |  none |
| <a id="copy_to_directory-kwargs"></a>kwargs |  Additional attributes passed to the underlying rule.   |  none |


<a id="expand_template"></a>

## expand_template

```starlark
load("//tools/bazel:files.bzl", "expand_template")

expand_template(name, **kwargs)
```

Fill in a template file with [expand_template](https://github.com/bazel-contrib/bazel-lib/blob/main/docs/expand_template.md).

`stamp_substitutions` take values such as `{{STABLE_VERSION}}` from a build with
`--config=release`.


**PARAMETERS**


| Name  | Description | Default Value |
| :------------- | :------------- | :------------- |
| <a id="expand_template-name"></a>name |  Target name.   |  none |
| <a id="expand_template-kwargs"></a>kwargs |  Additional attributes passed to the underlying rule.   |  none |


