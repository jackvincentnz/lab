"""# Packaging

Shared defaults for the [rules_pkg](https://bazelbuild.github.io/rules_pkg/latest.html) rules, under
their upstream names.

- `pkg_files` builds no archive. It picks files and sets their paths inside one, for `pkg_tar` or
  `pkg_zip` to pack.
- `pkg_tar` builds a tar archive, compressed with gzip by default, such as a layer for `oci_image`.
- `pkg_zip` builds a zip archive, such as a `.mcpb` Claude Desktop extension.
"""

load("@rules_pkg//:pkg.bzl", _pkg_tar = "pkg_tar", _pkg_zip = "pkg_zip")
load("@rules_pkg//pkg:mappings.bzl", _pkg_files = "pkg_files")

def pkg_files(name, **kwargs):
    """Set the paths of files inside an archive with [pkg_files](https://bazelbuild.github.io/rules_pkg/latest.html#pkg_files).

    Pass the target to the `srcs` of `pkg_tar` or `pkg_zip`.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _pkg_files(
        name = name,
        **kwargs
    )

def pkg_tar(name, **kwargs):
    """Build a tar archive with [pkg_tar](https://bazelbuild.github.io/rules_pkg/latest.html#pkg_tar).

    Defaults to a `tar.gz` archive; override `extension` for another format.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _pkg_tar(
        name = name,
        extension = kwargs.pop("extension", "tar.gz"),
        **kwargs
    )

def pkg_zip(name, **kwargs):
    """Build a zip archive with [pkg_zip](https://bazelbuild.github.io/rules_pkg/latest.html#pkg_zip).

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _pkg_zip(
        name = name,
        **kwargs
    )
