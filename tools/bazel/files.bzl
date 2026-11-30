"""# Files

Shared rules that copy, arrange and fill in files.
"""

load("@aspect_bazel_lib//lib:copy_to_directory.bzl", _copy_to_directory = "copy_to_directory")
load("@aspect_bazel_lib//lib:expand_template.bzl", _expand_template = "expand_template")

def copy_to_directory(name, **kwargs):
    """Copy files into one output directory with [copy_to_directory](https://github.com/bazel-contrib/bazel-lib/blob/main/docs/copy_to_directory.md).

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _copy_to_directory(
        name = name,
        **kwargs
    )

def expand_template(name, **kwargs):
    """Fill in a template file with [expand_template](https://github.com/bazel-contrib/bazel-lib/blob/main/docs/expand_template.md).

    `stamp_substitutions` take values such as `{{STABLE_VERSION}}` from a build with
    `--config=release`.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _expand_template(
        name = name,
        **kwargs
    )
