"""# Packaging

Shared defaults for the [rules_pkg](https://bazelbuild.github.io/rules_pkg/latest.html) rules, under
their upstream names.

- `pkg_tar` builds a tar archive, compressed with gzip by default, such as a layer for `oci_image`.
"""

load("@rules_pkg//:pkg.bzl", _pkg_tar = "pkg_tar")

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
