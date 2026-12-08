"""# JavaScript

Shared JavaScript wrappers keep external rules in one place.
"""

load(
    "@aspect_rules_js//js:defs.bzl",
    _js_binary = "js_binary",
    _js_image_layer = "js_image_layer",
    _js_info_files = "js_info_files",
    _js_library = "js_library",
    _js_run_binary = "js_run_binary",
    _js_run_devserver = "js_run_devserver",
    _js_test = "js_test",
)
load("@aspect_rules_js//npm:defs.bzl", _npm_package = "npm_package")

def js_library(name, **kwargs):
    """Declare a [js_library](https://github.com/aspect-build/rules_js/blob/main/js/defs.bzl) with the upstream attributes.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _js_library(
        name = name,
        **kwargs
    )

def js_run_binary(name, **kwargs):
    """Declare a [js_run_binary](https://github.com/aspect-build/rules_js/blob/main/js/defs.bzl) with the upstream attributes.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _js_run_binary(
        name = name,
        **kwargs
    )

def js_run_devserver(name, **kwargs):
    """Declare a [js_run_devserver](https://github.com/aspect-build/rules_js/blob/main/js/defs.bzl) with the upstream attributes.

    Adds the root `package.json` to `data`, so that Node and Electron load the
    compiled `.js` files it runs as ES modules.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _js_run_devserver(
        name = name,
        data = kwargs.pop("data", []) + ["//:package_json"],
        **kwargs
    )

def js_test(name, **kwargs):
    """Declare a [js_test](https://github.com/aspect-build/rules_js/blob/main/js/defs.bzl) with the upstream attributes.

    Adds the root `package.json` to `data`, so that Node and Electron load the
    compiled `.js` files it runs as ES modules.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _js_test(
        name = name,
        data = kwargs.pop("data", []) + ["//:package_json"],
        **kwargs
    )

def js_binary(name, **kwargs):
    """Declare a [js_binary](https://github.com/aspect-build/rules_js/blob/main/js/defs.bzl) with the upstream attributes.

    Adds the root `package.json` to `data`, so that Node and Electron load the
    compiled `.js` files it runs as ES modules.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _js_binary(
        name = name,
        data = kwargs.pop("data", []) + ["//:package_json"],
        **kwargs
    )

def js_image_layer(name, **kwargs):
    """Declare a [js_image_layer](https://github.com/aspect-build/rules_js/blob/main/js/defs.bzl) with the upstream attributes.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _js_image_layer(
        name = name,
        **kwargs
    )

def js_info_files(name, **kwargs):
    """Declare a [js_info_files](https://github.com/aspect-build/rules_js/blob/main/js/defs.bzl) with the upstream attributes.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _js_info_files(
        name = name,
        **kwargs
    )

def npm_package(name, **kwargs):
    """Declare an [npm_package](https://github.com/aspect-build/rules_js/blob/main/npm/defs.bzl) with the upstream attributes.

    Args:
        name: Target name.
        **kwargs: Additional attributes passed to the underlying rule.
    """
    _npm_package(
        name = name,
        **kwargs
    )
