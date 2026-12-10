import platform


class _NoWMI:
    """WMI is hung on this PC (platform.system() never returns): every query fails fast, platform falls back to `ver`
    (Python 3.13 checks `not _wmi`; 3.12 calls exec_query directly, so a None is not enough there)"""

    def __bool__(self):
        return False

    def exec_query(self, *a, **k):
        raise OSError("WMI disabled on this PC")


platform._wmi = _NoWMI()
