# Grad-CAM Clinical Explainability in Multi-Backbone Ensembles

When combining EfficientNet, ResNet, and MobileNet for 4-class Diabetic Retinopathy screening (`retinobolic`), hooking into the final convolutional layer of each backbone lets us compute weighted class-activation heatmaps without slowing down inference.
