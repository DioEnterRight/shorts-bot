import platform

platform._wmi = None  # WMI is hung on this PC (platform.system() never returns); fall back to `ver`
