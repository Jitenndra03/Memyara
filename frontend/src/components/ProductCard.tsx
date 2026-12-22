import { ShoppingBag } from 'lucide-react';

export interface ProductCardProps {
  name: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  price: string;
  onAddToCart: () => void;
}

export default function ProductCard({
  name,
  description,
  imageSrc,
  imageAlt,
  price,
  onAddToCart,
}: ProductCardProps) {
  return (
    <article className="product-card">
      <img className="product-card-image" src={imageSrc} alt={imageAlt} />
      <div className="product-card-content">
        <h3 className="product-card-name">{name}</h3>
        <p className="product-card-description">{description}</p>
        <div className="product-card-purchase">
          <span className="product-card-price">{price}</span>
          <button className="product-card-add" type="button" onClick={onAddToCart}>
            <ShoppingBag size={15} aria-hidden="true" />
            Add to cart
          </button>
        </div>
      </div>
    </article>
  );
}
