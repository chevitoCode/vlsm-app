#!/usr/bin/env python3
"""
Calculadora VLSM IPv4 - servidor Flask local.
"""
import ipaddress
import math
import threading
import time
import webbrowser

from flask import Flask, jsonify, render_template, request


app = Flask(__name__)


def required_block_size(hosts: int) -> int:
    """Return the smallest IPv4 subnet block that can hold the requested hosts."""
    needed = hosts + 2
    if needed <= 4:
        return 4
    return 2 ** math.ceil(math.log2(needed))


def prefix_from_block(block_size: int) -> int:
    return 32 - int(math.log2(block_size))


def allocate_vlsm(base_cidr: str, requirements: list[dict]):
    try:
        base_network = ipaddress.IPv4Network(base_cidr, strict=False)
    except ValueError as exc:
        return None, None, f"Red base invalida: {exc}"

    if base_network.prefixlen >= 31:
        return None, None, "La red base debe tener al menos 4 direcciones disponibles."

    sorted_reqs = sorted(requirements, key=lambda item: item["hosts"], reverse=True)
    allocations = []
    current_ip_int = int(base_network.network_address)
    base_end_int = int(base_network.broadcast_address)

    for req in sorted_reqs:
        block = required_block_size(req["hosts"])
        prefix = prefix_from_block(block)

        if current_ip_int + block - 1 > base_end_int:
            return (
                None,
                None,
                f"Sin espacio para '{req['name']}' (necesita /{prefix} = {block} IPs).",
            )

        subnet_addr = ipaddress.IPv4Address(current_ip_int)
        subnet = ipaddress.IPv4Network((str(subnet_addr), prefix), strict=False)
        usable = block - 2
        efficiency = round(req["hosts"] / usable * 100, 1)

        allocations.append(
            {
                "name": req["name"],
                "requested": req["hosts"],
                "block": block,
                "cidr": f"{subnet.network_address}/{prefix}",
                "prefix": prefix,
                "netmask": str(subnet.netmask),
                "wildcard": str(subnet.hostmask),
                "network": str(subnet.network_address),
                "first_ip": str(subnet.network_address + 1),
                "last_ip": str(subnet.broadcast_address - 1),
                "broadcast": str(subnet.broadcast_address),
                "usable": usable,
                "efficiency": efficiency,
            }
        )
        current_ip_int += block

    remaining = []
    if current_ip_int <= base_end_int:
        first_free = ipaddress.IPv4Address(current_ip_int)
        last_free = ipaddress.IPv4Address(base_end_int)
        for net in ipaddress.summarize_address_range(first_free, last_free):
            free = net.num_addresses - 2 if net.num_addresses >= 4 else 0
            remaining.append(
                {"cidr": str(net), "free_hosts": free, "prefix": net.prefixlen}
            )

    total_ips = base_network.num_addresses
    used_ips = sum(row["block"] for row in allocations)
    used_pct = round(used_ips / total_ips * 100, 1)

    summary = {
        "base": str(base_network),
        "total_ips": total_ips,
        "used_ips": used_ips,
        "used_pct": used_pct,
        "free_ips": total_ips - used_ips,
        "subnets": len(allocations),
    }

    return allocations, remaining, summary


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/calculate", methods=["POST"])
def calculate():
    data = request.get_json(silent=True) or {}
    base_cidr = (data.get("network") or "").strip()
    raw_subnets = data.get("subnets", [])

    if not base_cidr:
        return jsonify({"error": "Debes ingresar una red base."}), 400

    requirements = []
    seen_names = set()
    for index, subnet in enumerate(raw_subnets, start=1):
        name = (subnet.get("name") or "").strip() or f"Subnet{index}"
        try:
            hosts = int(subnet.get("hosts", 0))
        except (ValueError, TypeError):
            return jsonify({"error": f"Hosts invalidos para '{name}'."}), 400

        if hosts <= 0:
            return jsonify({"error": f"Hosts invalidos para '{name}'."}), 400

        normalized_name = name.casefold()
        if normalized_name in seen_names:
            return jsonify({"error": f"Nombre de subred duplicado: '{name}'."}), 400
        seen_names.add(normalized_name)

        requirements.append({"name": name, "hosts": hosts})

    if not requirements:
        return jsonify({"error": "Agrega al menos una subred."}), 400

    allocations, remaining, result = allocate_vlsm(base_cidr, requirements)

    if allocations is None:
        return jsonify({"error": result}), 400

    return jsonify(
        {
            "allocations": allocations,
            "remaining": remaining,
            "summary": result,
        }
    )


def open_browser():
    time.sleep(1)
    webbrowser.open("http://127.0.0.1:5000")


if __name__ == "__main__":
    threading.Thread(target=open_browser, daemon=True).start()
    print("\n  Calculadora VLSM corriendo en http://127.0.0.1:5000")
    print("  Presiona Ctrl+C para detener.\n")
    app.run(debug=False, port=5000)
