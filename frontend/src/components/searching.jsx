"use client";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import { Search } from "lucide-react";

export default function SearchComp() {
  const searchParams = useSearchParams();
  const keyword = searchParams.get("keyword") || "";
  const router = useRouter();
  const [search, setSearch] = useState(keyword);
  const handleSearch = async (e) => {
    e.preventDefault();
    router.push(`?keyword=${encodeURIComponent(search.trim())}`);
  };
  return (
    <div>
      <form action="" onSubmit={handleSearch} className="w-[30%] flex gap-2">
        <Input
          type="text"
          aria-label="Cari"
          placeholder="Cari..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button type="submit" icon={Search}>
          Search
        </Button>
      </form>
    </div>
  );
}
