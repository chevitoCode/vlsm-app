from app import allocate_vlsm, app


def test_allocate_vlsm_sorts_by_host_need():
    allocations, remaining, summary = allocate_vlsm(
        "192.168.1.0/24",
        [
            {"name": "Small", "hosts": 10},
            {"name": "Large", "hosts": 100},
            {"name": "Medium", "hosts": 50},
        ],
    )

    assert summary["base"] == "192.168.1.0/24"
    assert [row["name"] for row in allocations] == ["Large", "Medium", "Small"]
    assert allocations[0]["cidr"] == "192.168.1.0/25"
    assert allocations[1]["cidr"] == "192.168.1.128/26"
    assert allocations[2]["cidr"] == "192.168.1.192/28"
    assert remaining[0]["cidr"] == "192.168.1.208/28"


def test_allocate_vlsm_rejects_network_without_space():
    allocations, remaining, error = allocate_vlsm(
        "10.0.0.0/30",
        [{"name": "TooLarge", "hosts": 3}],
    )

    assert allocations is None
    assert remaining is None
    assert "Sin espacio" in error


def test_allocate_vlsm_rejects_tiny_base_network():
    allocations, remaining, error = allocate_vlsm(
        "10.0.0.0/31",
        [{"name": "A", "hosts": 1}],
    )

    assert allocations is None
    assert remaining is None
    assert "al menos 4 direcciones" in error


def test_calculate_endpoint_rejects_duplicate_names():
    client = app.test_client()
    response = client.post(
        "/calculate",
        json={
            "network": "192.168.1.0/24",
            "subnets": [
                {"name": "Ventas", "hosts": 20},
                {"name": "ventas", "hosts": 10},
            ],
        },
    )

    assert response.status_code == 400
    assert "duplicado" in response.get_json()["error"]
