"""The products' API. It has no DELETE, because a product is archived instead (PROD-5)."""

from typing import Any

from fastapi import APIRouter

from accountable import db
from accountable.auth import CurrentUser
from accountable.products import products
from accountable.products.schemas import ProductCreate, ProductOut, ProductUpdate
from accountable.schemas import changes

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("", response_model=list[ProductOut])
def list_all() -> Any:
    with db.read() as conn:
        return products.list_products(conn)


@router.post("", status_code=201, response_model=ProductOut)
def create(body: ProductCreate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        product_id = products.create_product(conn, body.model_dump(), by=user.id)
        return products.get_product(conn, product_id)


@router.get("/{product_id}", response_model=ProductOut)
def detail(product_id: int) -> Any:
    with db.read() as conn:
        return products.get_product(conn, product_id)


@router.patch("/{product_id}", response_model=ProductOut)
def edit(product_id: int, body: ProductUpdate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        products.update_product(conn, product_id, changes(body), by=user.id)
        return products.get_product(conn, product_id)
