package com.sejal.e_commerce.dto;

public class TopProduct {

    private Long id;
    private String name;
    private double revenue;
    private long units;

    public TopProduct() {
    }

    public TopProduct(Long id, String name, double revenue, long units) {
        this.id = id;
        this.name = name;
        this.revenue = revenue;
        this.units = units;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public double getRevenue() {
        return revenue;
    }

    public void setRevenue(double revenue) {
        this.revenue = revenue;
    }

    public long getUnits() {
        return units;
    }

    public void setUnits(long units) {
        this.units = units;
    }
}